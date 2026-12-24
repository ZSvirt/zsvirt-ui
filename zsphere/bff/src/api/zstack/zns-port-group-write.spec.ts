import { Logger } from '@nestjs/common'
import { ApolloError } from 'apollo-server-errors'
import { AxiosError } from 'axios'
import { from, of, throwError, type Observable } from 'rxjs'

import { ZSLoggerService } from '@/common/logger/logger.service'
import {
  ManagementWriteOutcomeUnknownError,
  ZsHttpService
} from '@/common/trans/zs-http-service/zs-http-service.service'

import { WebhookCallbackService } from './base/webhook-callback.service'
import { CreatePortGroupAction } from './CreatePortGroupAction'

jest.mock('dayjs', () => ({ __esModule: true, default: jest.requireActual('dayjs') }))

const session = 'synthetic-zns-post-fixture-9a46'
const authorization = `OAuth ${session}`
const params = { vSwitchUuid: 'switch', name: 'port-group', vlan: 42 }
const info = { apiId: 'zns-write-api', actionId: 'zns-write-action', trackWriteOutcome: true }
const inventory = { uuid: 'port-group' }
const auditSelector = {
  where: expect.objectContaining({ apiId: info.apiId, status: 'Running' }),
  limit: 1
}

function setup(send: (webhook: WebhookCallbackService) => Observable<unknown>) {
  const action = new CreatePortGroupAction()
  const transport = new ZsHttpService()
  const webhook = new WebhookCallbackService()
  const inspector = jest.fn()
  const update = jest.fn().mockResolvedValue([1])
  class AuditRow {
    static update = update
    constructor(record: object) {
      Object.assign(this, record)
    }
  }
  const textLog = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
  const jsonLog = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  const jsonDebug = jest.spyOn(console, 'debug').mockImplementation(() => undefined)
  const logger = new ZSLoggerService('ZNS write regression')
  const post = jest.fn(() => send(webhook))
  Object.assign(transport, {
    configService: {
      get: (key: string) =>
        ({ API_INSPECTOR: 'true', HOST: 'localhost', PORT: '1234', ZS_MN_SERVER: 'http://mn' })[key]
    },
    httpService: { post },
    webhookCallbackService: webhook,
    pubSubService: { apiInspector: inspector },
    logger
  })
  Object.assign(action, {
    context: { req: { headers: { 'x-session-id': session } } },
    webhookCallbackService: webhook,
    zsHttpService: transport,
    zsActionApi: { create: async (record: object) => new AuditRow(record), update },
    cacheService: { get: async () => ({ sessionId: session }) },
    logger
  })
  return { action, transport, webhook, post, inspector, update, jsonLog, jsonDebug, textLog }
}

function rejectsHttp(status: number, data: unknown) {
  return Object.assign(new AxiosError(`response ${authorization}`, 'ERR_BAD_RESPONSE'), {
    request: { headers: { Authorization: authorization } },
    response: { status, data }
  })
}

function expectNoSession(value: unknown) {
  // Boolean assertion prevents even the synthetic credential from appearing in test failures.
  expect(JSON.stringify(value).includes(session)).toBe(false)
}

afterEach(() => {
  new WebhookCallbackService().remove(info.apiId)
  jest.restoreAllMocks()
})

it('never emits ordinary exception messages through the tracked POST JSON logger', async () => {
  const failure = Object.assign(new Error(authorization), {
    config: { headers: { Authorization: authorization } },
    cause: { authorization }
  })
  const { action, jsonLog, webhook } = setup(() => throwError(() => failure))

  await expect(action.call(params, info)).rejects.toBeInstanceOf(ApolloError)
  expect(jsonLog).toHaveBeenCalled()
  expectNoSession(jsonLog.mock.calls)
  expect(webhook.get(info.apiId)).toBeUndefined()
})

it('never emits inspector exceptions through the tracked POST text logger', async () => {
  const { action, inspector, textLog } = setup(() => of({ status: 200, data: { inventory } }))
  inspector.mockImplementation(() => {
    throw Object.assign(new Error('inspector failure'), { authorization })
  })

  await expect(action.call(params, info)).resolves.toEqual({ inventory })
  expect(textLog).toHaveBeenCalled()
  expectNoSession(textLog.mock.calls)
})

it('keeps raw request and returned bodies out of the tracked POST inspector payload', async () => {
  const body = { inventory, nested: { authorization } }
  const { action, inspector } = setup(() => of({ status: 200, data: body }))

  await expect(action.call({ ...params, systemTags: [authorization] }, info)).resolves.toBe(body)
  const payloads = inspector.mock.calls.map(([event]) => event.payload)
  expect(payloads.map(payload => payload.type)).toEqual(['Request', 'Response'])
  expectNoSession(payloads)
})

it.each([200, 202])(
  'keeps secrets out of successful HTTP %i audit and completion logs',
  async status => {
    const body = { inventory, sessionId: session, nested: { authorization } }
    const { action, update, jsonDebug, webhook } = setup(callbacks =>
      from(
        Promise.resolve().then(() => {
          if (status === 202) callbacks.success(info.apiId, body)
          return { status, data: status === 200 ? body : { apiTimeout: 10 } }
        })
      )
    )

    await expect(action.call(params, info)).resolves.toBe(body)
    expectNoSession(update.mock.calls)
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'Success', resp: { inventory } }),
      auditSelector
    )
    expectNoSession(jsonDebug.mock.calls)
    expect(webhook.get(info.apiId)).toBeUndefined()
  }
)

it('records a callback business failure without audit or downstream error exposing the webhook payload', async () => {
  const body = { error: { code: 'SYS.1006', details: authorization }, authorization }
  const { action, update, jsonDebug, webhook } = setup(callbacks =>
    from(
      Promise.resolve().then(() => {
        callbacks.fail(info.apiId, body)
        return { status: 202, data: { apiTimeout: 10 } }
      })
    )
  )

  const result = action.call(params, info)
  await expect(result).rejects.toMatchObject({ error: { code: 'SYS.1006' } })
  await result.catch(error => expectNoSession(error))
  expectNoSession(update.mock.calls)
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({
      status: 'Failed',
      resp: { name: 'apiError', error: { code: 'SYS.1006' } }
    }),
    auditSelector
  )
  expectNoSession(jsonDebug.mock.calls)
  expect(webhook.get(info.apiId)).toBeUndefined()
})

it('keeps safe callback failure details available in task history without persisting credentials', async () => {
  const { action, update, jsonLog, jsonDebug } = setup(callbacks =>
    from(
      Promise.resolve().then(() => {
        callbacks.fail(info.apiId, {
          error: {
            code: 'SYS.1006',
            description: 'ZNS management connection is unavailable',
            details: 'Cannot connect to the ZNS manager',
            i18nDetails: authorization
          },
          authorization
        })
        return { status: 202, data: { apiTimeout: 10 } }
      })
    )
  )

  await expect(action.call(params, info)).rejects.toMatchObject({
    error: { code: 'SYS.1006', details: 'Cannot connect to the ZNS manager' }
  })
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({
      status: 'Failed',
      resp: {
        name: 'apiError',
        error: {
          code: 'SYS.1006',
          description: 'ZNS management connection is unavailable',
          details: 'Cannot connect to the ZNS manager'
        }
      }
    }),
    auditSelector
  )
  expectNoSession([update.mock.calls, jsonLog.mock.calls, jsonDebug.mock.calls])
})

it('classifies an unstructured gateway 503 as unknown without leaking its echoed OAuth', async () => {
  const { action, jsonLog, update, webhook } = setup(() =>
    throwError(() => rejectsHttp(503, `Gateway unavailable: ${authorization}`))
  )

  await expect(action.call(params, info)).rejects.toBeInstanceOf(ManagementWriteOutcomeUnknownError)
  expectNoSession(jsonLog.mock.calls)
  expectNoSession(update.mock.calls)
  expect(webhook.get(info.apiId)).toBeUndefined()
})

it('treats a structured 503 as definitive even when its code is unsafe to log', async () => {
  const { action, jsonLog } = setup(() =>
    throwError(() => rejectsHttp(503, { error: { code: session } }))
  )
  const failure = await action.call(params, info).catch(error => error)
  expect(failure).toMatchObject({ extensions: { code: 'ZNS_WRITE_REJECTED', status: 503 } })
  expectNoSession([failure, jsonLog.mock.calls])
})

it('keeps safe HTTP failure details in task history but out of transport logs', async () => {
  const business = {
    code: 'IPAM.4090',
    description: 'IP range overlaps an existing range',
    details: '192.0.2.10–192.0.2.20 overlaps Range A',
    i18nDetails: 'The IP range overlaps an existing range'
  }
  const { action, jsonLog, update } = setup(() =>
    throwError(() => rejectsHttp(409, { error: business, authorization }))
  )
  const failure = await action.call(params, info).catch(error => error)
  expect(failure).toMatchObject({ extensions: { code: 'IPAM.4090', status: 409 } })
  expect(JSON.parse(failure.message)).toEqual(business)
  expectNoSession([failure, jsonLog.mock.calls, update.mock.calls])
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({ status: 'Failed', resp: { status: 409, error: business } }),
    auditSelector
  )
  expect(JSON.stringify(jsonLog.mock.calls)).not.toContain(business.details)
})

it('waits for the failed audit transition before rejecting a tracked write', async () => {
  const { action, update } = setup(() =>
    throwError(() => rejectsHttp(409, { error: { code: 'IPAM.4090' } }))
  )
  let resolve!: (rows: [number]) => void
  const persisted = new Promise<[number]>(done => {
    resolve = done
  })
  let start!: () => void
  const started = new Promise<void>(done => {
    start = done
  })
  update.mockImplementationOnce(() => {
    start()
    return persisted
  })
  let rejected = false
  const result = action.call(params, info).catch(error => {
    rejected = true
    return error
  })
  await started
  await new Promise(setImmediate)
  expect(rejected).toBe(false)
  resolve([1])
  await expect(result).resolves.toMatchObject({ extensions: { code: 'IPAM.4090' } })
})

it('reports an audit transition updating zero rows without undoing a successful write', async () => {
  const { action, update, webhook } = setup(() => of({ status: 200, data: { inventory } }))
  const auditWarning = jest.spyOn(Logger, 'error').mockImplementation(() => undefined)
  update.mockResolvedValueOnce([0])

  await expect(action.call(params, info)).resolves.toEqual({ inventory })
  expect(auditWarning).toHaveBeenCalledWith(expect.any(String), 'ZnsPortGroupWrite')
  expect(webhook.get(info.apiId)).toBeUndefined()
})

it.each([409, 503])(
  'preserves a definitive HTTP %i business rejection despite an early success callback',
  async status => {
    const { action, jsonLog, jsonDebug, update, webhook } = setup(callbacks =>
      from(
        Promise.resolve().then(() => {
          callbacks.success(info.apiId, { inventory })
          throw rejectsHttp(status, {
            error: { code: 'SYS.1006', details: authorization },
            authorization
          })
        })
      )
    )

    const result = await action.call(params, info).catch(error => error)
    expect(result).toBeInstanceOf(ApolloError)
    expect(result).not.toBeInstanceOf(ManagementWriteOutcomeUnknownError)
    expectNoSession(result)
    expect(JSON.parse(result.message)).toEqual({ code: 'SYS.1006' })
    expect(update).toHaveBeenCalledTimes(1)
    expectNoSession(update.mock.calls)
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'Failed', resp: { status, error: { code: 'SYS.1006' } } }),
      auditSelector
    )
    expectNoSession(jsonLog.mock.calls)
    expectNoSession(jsonDebug.mock.calls)
    expect(webhook.get(info.apiId)).toBeUndefined()
  }
)
