import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'

import { ApolloError } from 'apollo-server-errors'

import type { ZsActionApi } from '@/model/zs-action-api.model'

import type { ActionAdvance } from './base/action-advance'
import type { ActionInfo } from './base/types'
import type { DeletePortGroupActionParam, DeletePortGroupResult } from './DeletePortGroupAction'
import { persistZnsApiAudit } from './zns-api-audit'

export type PortGroupProbe = (signal: AbortSignal) => Promise<'present' | 'absent' | 'unavailable'>

type Outcome =
  | { value: DeletePortGroupResult }
  | { error: ApolloError; audit?: object; retry?: 'verify' | 'present' }
type ManagementError = {
  error?: ManagementError
  cause?: ManagementError
  code?: unknown
  status?: unknown
  statusCode?: unknown
  message?: unknown
  description?: unknown
  details?: unknown
}

const RECOVERY_MS = 30_000
const REQUEST_MS = 5_000
const MAX_SUBMISSIONS = 3
const FIRST_POLL_MS = 1_000
const MAX_POLL_MS = 5_000
const transientStatuses = new Set([429, 502, 503, 504])
const denialText =
  /\bSYS\.100[56]\b|unauthenti|unauthori|forbidden|permission|authentication|session.{0,24}(?:expired|invalid|not found)|(?:expired|invalid).{0,24}session|无权限|会话.{0,12}(?:过期|失效)/i

function rawManagementCode(data: unknown): unknown {
  const payload = data as ManagementError | undefined
  return payload?.error?.code ?? payload?.code
}

function managementCode(data: unknown, sessionId: string): string | undefined {
  const code = rawManagementCode(data)
  return typeof code === 'string' &&
    /^[A-Z][A-Z0-9]{0,15}\.\d{4,8}$/.test(code) &&
    !code.includes(sessionId)
    ? code
    : undefined
}

function hasManagementCode(data: unknown): boolean {
  const code = rawManagementCode(data)
  return typeof code === 'string' && code.trim() !== ''
}

function isDenied(value: unknown, depth = 0): boolean {
  if (!value || depth === 5) return false
  if (typeof value === 'string') return denialText.test(value)
  const failure = value as ManagementError
  return (
    [failure.status, failure.statusCode, failure.code].some(
      status => status === 401 || status === 403 || status === '401' || status === '403'
    ) ||
    [failure.code, failure.message, failure.description, failure.details].some(
      field => typeof field === 'string' && denialText.test(field)
    ) ||
    isDenied(failure.error, depth + 1) ||
    isDenied(failure.cause, depth + 1)
  )
}

async function finalize(record: ZsActionApi | null | undefined, result: Outcome) {
  if (!record) return
  const status = 'value' in result ? 'Success' : result.audit ? 'Failed' : 'Unknown'
  const resp =
    'value' in result
      ? {}
      : (result.audit ?? {
          error: { code: result.error.extensions.code },
          observationCode: result.error.extensions.observationCode
        })
  try {
    await persistZnsApiAudit(record, status, resp)
  } catch {
    throw new ApolloError(
      'Could not save the ZNS port-group DELETE audit result',
      'ZNS_PORT_GROUP_DELETE_AUDIT_UPDATE_FAILED'
    )
  }
}

function httpRejection(status: number, code?: string): ApolloError {
  return new ApolloError(
    `Management node rejected ZNS port-group DELETE (${status}${code ? `, ${code}` : ''})`,
    code ?? 'ZNS_PORT_GROUP_DELETE_REJECTED',
    { status }
  )
}

function unknownOutcome(observationCode?: string): ApolloError {
  return new ApolloError(
    'Management node port-group DELETE outcome could not be confirmed',
    'ZNS_PORT_GROUP_DELETE_OUTCOME_UNKNOWN',
    observationCode ? { observationCode } : undefined
  )
}

export async function compensateZnsPortGroupDelete(
  action: ActionAdvance,
  params: Pick<DeletePortGroupActionParam, 'uuid'>,
  info: ActionInfo & { sessionId: string },
  probe: PortGroupProbe
): Promise<DeletePortGroupResult> {
  const path = `/l3-networks/port-group/${params.uuid}`
  let deadline = performance.now() + RECOVERY_MS
  const remaining = () => Math.max(0, Math.ceil(deadline - performance.now()))
  const requestSignal = () => AbortSignal.timeout(Math.min(remaining(), REQUEST_MS))
  const unknownObservation = (error: unknown) => {
    const message = (error as ManagementError | undefined)?.message
    const denialCode =
      typeof message === 'string' ? /\bSYS\.100[56]\b/.exec(message)?.[0] : undefined
    const code =
      managementCode(error, info.sessionId) ??
      (denialCode && !denialCode.includes(info.sessionId) ? denialCode : undefined)
    return unknownOutcome(
      code ?? (isDenied(error) ? 'ZNS_PORT_GROUP_DELETE_OBSERVATION_DENIED' : undefined)
    )
  }
  const failedJob = (error: unknown): Outcome => {
    const code = managementCode(error, info.sessionId)
    return {
      error: new ApolloError(
        'Management node reported that the ZNS port-group DELETE job failed',
        code ?? 'ZNS_PORT_GROUP_DELETE_JOB_FAILED'
      ),
      audit: code ? { error: { code } } : { name: 'apiError' },
      retry: isDenied(error) ? undefined : 'verify'
    }
  }

  const inspectInventory = async () => {
    const signal = requestSignal()
    const unsubscribe = new AbortController()
    const expiry = once(signal, 'abort', { signal: unsubscribe.signal }).then(
      () => 'unavailable' as const
    )
    try {
      return await Promise.race([Promise.resolve().then(() => probe(signal)), expiry])
    } finally {
      unsubscribe.abort()
    }
  }

  const observe = async (apiId: string): Promise<Outcome> => {
    const callbacks = action.webhookCallbackService
    let completed: Outcome | undefined
    let finish!: (result: Outcome) => void
    const callback = new Promise<Outcome>(resolve => {
      finish = result => {
        completed = result
        resolve(result)
      }
    })
    const onSuccess = (value: DeletePortGroupResult) => finish({ value })

    try {
      callbacks.set(apiId, onSuccess, (error: unknown) => finish(failedJob(error)))
      callbacks.update(apiId, { diagnosticsMetadataOnly: true })
      // Register the original job before dispatch: a webhook can beat the HTTP receipt.
      const response = await action.zsHttpService.requestWithStatus('DELETE', path, {
        ...info,
        apiId,
        signal: requestSignal()
      })
      const code = managementCode(response?.data, info.sessionId)
      if (response) {
        const { status } = response
        if (
          isDenied(response.data) ||
          (status !== 202 &&
            (hasManagementCode(response.data) ||
              (status >= 400 && status < 500 && !transientStatuses.has(status))))
        ) {
          return {
            error: httpRejection(status, code),
            audit: { status, ...(code && { error: { code } }) }
          }
        }
        if (status === 200) {
          return { value: response.data as DeletePortGroupResult }
        }
        if (status === 204) {
          return { value: {} }
        }
        if (status === 202) {
          // An accepted DELETE still gets the management node's normal callback window.
          const receipt = response.data as { apiTimeout?: unknown } | undefined
          const apiTimeout = receipt?.apiTimeout
          const timeout =
            typeof apiTimeout === 'number' && apiTimeout > 0 && apiTimeout <= 2 ** 31 - 1
              ? apiTimeout
              : 30 * 60_000
          const pause = new AbortController()
          try {
            const result = await Promise.race([
              callback,
              delay(timeout, undefined, { signal: pause.signal })
            ])
            if (result) return result
          } finally {
            pause.abort()
            deadline = Math.max(deadline, performance.now() + RECOVERY_MS)
          }
        }
        if (status !== 202 && !transientStatuses.has(status)) {
          return completed ?? { error: unknownOutcome() }
        }
      }

      let pending = response?.status === 202
      let unseen = 0
      let interval = FIRST_POLL_MS
      while (remaining() > 0) {
        if (completed) return completed
        const inventory = await inspectInventory()
        if (completed) return completed
        if (inventory === 'absent') {
          return { value: {} }
        }
        if (remaining() === 0) break

        const job = await action.zsHttpService.requestWithStatus(
          'GET',
          `/api-jobs/${encodeURIComponent(apiId)}`,
          { sessionId: info.sessionId, actionId: info.actionId, signal: requestSignal() }
        )
        if (completed) return completed
        const jobCode = managementCode(job?.data, info.sessionId)
        if (job && (job.status === 401 || job.status === 403 || isDenied(job.data))) {
          return {
            error: unknownOutcome(jobCode ?? 'ZNS_PORT_GROUP_DELETE_OBSERVATION_DENIED')
          }
        }
        if (job?.status === 503 && hasManagementCode(job.data)) {
          return failedJob(job.data)
        }
        if (
          job?.status === 200 &&
          job.data &&
          typeof job.data === 'object' &&
          !Array.isArray(job.data)
        ) {
          return hasManagementCode(job.data) || (job.data as ManagementError).error
            ? failedJob(job.data)
            : { value: job.data as DeletePortGroupResult }
        }
        if (job?.status === 202) {
          pending = true
        } else if (
          job?.status === 404 &&
          (!hasManagementCode(job.data) || jobCode === 'SYS.1003')
        ) {
          // A single missing job is not proof of non-dispatch. Allow a replay only after a grace
          // interval and repeat lookup, never after acceptance is observed (even if 404 follows).
          if (!pending && ++unseen >= 2 && inventory === 'present') {
            return { error: unknownOutcome(), retry: 'present' }
          }
        } else {
          if (job && (hasManagementCode(job.data) || !transientStatuses.has(job.status))) {
            return { error: unknownOutcome(jobCode ?? `HTTP_${job.status}`) }
          }
          unseen = 0
        }

        const pause = new AbortController()
        try {
          await Promise.race([
            callback,
            delay(Math.min(interval, remaining()), undefined, { signal: pause.signal })
          ])
        } finally {
          pause.abort()
        }
        interval = Math.min(interval * 2, MAX_POLL_MS)
      }
      return completed ?? { error: unknownOutcome() }
    } catch (error) {
      return completed ?? { error: unknownObservation(error) }
    } finally {
      if (callbacks.get(apiId)?.resolve === onSuccess) {
        callbacks.remove(apiId)
      }
    }
  }

  let failure: unknown = unknownOutcome()
  for (let attempt = 0; attempt < MAX_SUBMISSIONS && remaining() > 0; attempt++) {
    const prepared = await action.preAction(
      attempt === 0 ? info : { ...info, apiId: undefined },
      true,
      action.constructor.name,
      params
    )
    const result = remaining() > 0 ? await observe(prepared.apiId) : { error: unknownOutcome() }
    await finalize(prepared.apiRecord, result)
    if ('value' in result) {
      return result.value
    }
    failure = result.error
    if (!result.retry || attempt + 1 === MAX_SUBMISSIONS) break
    if (result.retry === 'verify') {
      let interval = FIRST_POLL_MS
      while (remaining() > 0) {
        await delay(Math.min(interval, remaining()))
        if (remaining() === 0) break
        const inventory = await inspectInventory().catch(error => {
          throw unknownObservation(error)
        })
        if (inventory === 'absent') return {}
        if (inventory === 'present') break
        interval = Math.min(interval * 2, MAX_POLL_MS)
      }
    }
  }
  throw failure
}
