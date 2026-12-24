import { Inject, Injectable } from '@nestjs/common'
import { CONTEXT } from '@nestjs/graphql'

import type { ActionInfo } from '@/api/zstack/base/types'
import { ZQLService } from '@/api/zstack/base/zql-query'
import { QueryGlobalConfigAction } from '@/api/zstack/QueryGlobalConfigAction'
import { QueryLongJobAction } from '@/api/zstack/QueryLongJobAction'
import { SubmitLongJobActionParam } from '@/api/zstack/SubmitLongJobAction'
import { LongJobState } from '@/common/enum'
import { Logger } from '@/common/logger/logger.decorator'
import type { ZSLoggerService } from '@/common/logger/logger.service'
import { normalizeLongJobState } from '@/common/long-job/long-job-state'
import { LongJobService } from '@/common/long-job/long-job.service'
import { ActionTaskState } from '@/common/model/action.model'
import { PubSubService } from '@/common/pub-sub/pub-sub.service'

import { normalizeUploadPackageJobResult } from './upload-package-target'
import { UploadPackageTargetNotReadyError } from './upload-package-target-not-ready.error'
import {
  buildUploadTargetPollTimeoutQueryParams,
  resolveUploadTargetPollTimeoutMs
} from './upload-target-poll-timeout'

const DEFAULT_UPLOAD_PACKAGE_POLL_INTERVAL_MS = 1000

export interface UploadPackageLongJobCallResult {
  actionId: string
  jobResult?: string
  transit?: string
}

export interface UploadPackageLongJobCallContext {
  actionId: string
  actionInfo: ActionInfo
  isLocalUpload: boolean
  sessionId: string
}

export interface UploadPackageLongJobSubmission<TSubmission> {
  longJobUuid: string
  longJobQueryUuid?: string
  response: TSubmission
}

export interface UploadPackageLongJobResolvedUpload {
  jobResult: Record<string, any>
  serializedJobResult: string
  transit: string
}

export interface UploadPackageLongJobCompletionContext<
  TSubmission
> extends UploadPackageLongJobCallContext {
  longJobUuid: string
  response: TSubmission
  uploadResult?: UploadPackageLongJobResolvedUpload
}

export interface UploadPackageLongJobStrategy<
  TSubmission = unknown,
  TResult = UploadPackageLongJobCallResult
> {
  systemTags?: string[]
  pollTimeoutMs?: number
  targetReadinessPolling?: boolean
  submit?: (
    context: UploadPackageLongJobCallContext
  ) => Promise<UploadPackageLongJobSubmission<TSubmission>>
  normalizeTarget?: (
    jobResult: Record<string, any>,
    context: UploadPackageLongJobCallContext
  ) => Promise<Record<string, any>> | Record<string, any>
  complete?: (
    context: UploadPackageLongJobCompletionContext<TSubmission>
  ) => Promise<TResult> | TResult
  normalizeError?: (error: unknown, target: 'caller' | 'notification') => Error
}


@Injectable()
export class UploadPackageLongJobService extends LongJobService {
  @Inject() zqlService: ZQLService
  @Inject() queryGlobalConfigAction: QueryGlobalConfigAction
  @Inject() queryLongJobAction: QueryLongJobAction
  @Inject() pubsubService: PubSubService
  @Inject(CONTEXT) protected readonly _context
  @Logger(UploadPackageLongJobService.name) private readonly logger?: ZSLoggerService

  sessionId: string
  result: Promise<any>

  constructor() {
    super()
  }

  protected get pollIntervalMs(): number {
    return this.toPositiveNumber(
      process.env.ZSV_UPLOAD_PACKAGE_LONG_JOB_POLL_INTERVAL_MS,
      DEFAULT_UPLOAD_PACKAGE_POLL_INTERVAL_MS
    )
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message
    }
    if (typeof error === 'string' && error) {
      return error
    }
    if (error && typeof error === 'object' && 'message' in error) {
      const message = (error as { message?: unknown }).message
      if (typeof message === 'string' && message) {
        return message
      }
    }
    return 'Upload package long job failed'
  }

  private logUploadPackage(stage: string, payload: Record<string, unknown>): void {
    this.logger?.debugJson({
      type: 'uploadPackage',
      stage,
      ...payload
    })
  }

  private stringifyClientError(error: unknown): string {
    return JSON.stringify({
      message: this.getErrorMessage(error)
    })
  }

  private toError(error: unknown): Error {
    if (error instanceof Error) {
      return error
    }

    return new Error(this.getErrorMessage(error))
  }

  private async markActionAndTaskFailed(jobId: string): Promise<void> {
    await Promise.allSettled([
      this.recordActionService.recordActionFailed(jobId),
      this.recordActionService.recordTaskFailed(jobId)
    ])
  }

  private async markRecordedLongJobFailed(longJobUuid?: string): Promise<void> {
    if (!longJobUuid) {
      return
    }
    await this.zsLongJob.update(
      { progress: 0, state: 'FAILED', lastOpDate: new Date() },
      { where: { longJobUuid } }
    )
  }

  private notifyFailure(jobId: string, resourceType: string, error: unknown): void {
    try {
      this.pubSubService.response({
        state: ActionTaskState.fail,
        sessionId: this.sessionId,
        actionId: jobId,
        type: resourceType,
        error: this.stringifyClientError(error)
      })
    } catch (notifyError) {
      console.error('Failed to notify upload package long job failure:', notifyError)
    }
  }

  async record(jobName, jobData, clientJobUuid, longJobUuid, resourceType): Promise<any> {
    this.sessionId = (this._context as any).req.headers['x-session-id']
    const currSession = await this._zsSession.findOne({
      where: { sessionId: this.sessionId }
    })
    await this.zsLongJob.create({
      longJobUuid,
      clientJobUuid,
      jobName,
      resourceType,
      data: jobData,
      progress: 0,
      state: 'RUNNING',
      userId: currSession.userId,
      createDate: new Date(),
      lastOpDate: new Date()
    })
  }

  protected async pollUploadLongJobResult(
    longJobUuid: string,
    context: UploadPackageLongJobCallContext,
    startedAt: number,
    timeoutMs: number,
    targetReadinessPolling: boolean,
    normalizeTarget: (
      jobResult: Record<string, any>,
      context: UploadPackageLongJobCallContext
    ) => Promise<Record<string, any>> | Record<string, any>
  ): Promise<Record<string, any>> {
    const deadline = startedAt + timeoutMs
    let pollCount = 0
    let lastState: string | undefined

    while (true) {
      const beforePoll = Date.now()
      const pollTimedOut = targetReadinessPolling
        ? beforePoll > deadline || (pollCount > 0 && beforePoll >= deadline)
        : timeoutMs > 0 && beforePoll - startedAt > timeoutMs
      if (pollTimedOut) {
        throw this.createPollTimeoutError(longJobUuid, lastState, pollCount, startedAt, timeoutMs)
      }

      pollCount += 1
      const requestBody = { conditions: [{ key: 'apiId', value: longJobUuid }] }
      const longJobResp = await this.queryLongJobAction.call(requestBody, {
        sessionId: context.sessionId
      })
      if (targetReadinessPolling && Date.now() > deadline) {
        throw this.createPollTimeoutError(longJobUuid, lastState, pollCount, startedAt, timeoutMs)
      }

      const longJob = longJobResp.inventories?.[0]

      this.logUploadPackage('upload-job-poll', {
        actionId: context.actionId,
        longJobUuid,
        pollCount,
        state: longJob?.state,
        found: Boolean(longJob),
        hasJobResult: Boolean(longJob?.jobResult),
        targetReadinessPolling,
        elapsedMs: Math.max(0, beforePoll - startedAt),
        timeoutMs
      })

      if (!longJob) {
        if (targetReadinessPolling) {
          await this.sleepBeforeNextPoll(
            longJobUuid,
            lastState,
            pollCount,
            startedAt,
            deadline,
            timeoutMs
          )
        } else {
          await this.sleep(this.pollIntervalMs)
        }
        continue
      }
      lastState = longJob.state

      if (targetReadinessPolling) {
        const state = normalizeLongJobState(longJob.state)
        if (state === LongJobState.Waiting) {
          await this.sleepBeforeNextPoll(
            longJobUuid,
            lastState,
            pollCount,
            startedAt,
            deadline,
            timeoutMs
          )
          continue
        }
        if (state !== LongJobState.Running && state !== LongJobState.Succeeded) {
          throw new Error(
            `Upload package long job cannot provide upload target in state: ${longJob.state ?? 'Unknown'}`
          )
        }

        if (!longJob.jobResult) {
          if (state === LongJobState.Succeeded) {
            throw new Error(`Upload package long job finished without jobResult: ${longJob.state}`)
          }
          await this.sleepBeforeNextPoll(
            longJobUuid,
            lastState,
            pollCount,
            startedAt,
            deadline,
            timeoutMs
          )
          continue
        }

        const result = this.parseJobResult(longJob.jobResult)
        result.realUuid = longJob.uuid
        try {
          const normalizedTarget = await normalizeTarget(result, context)
          if (Date.now() > deadline) {
            throw this.createPollTimeoutError(
              longJobUuid,
              lastState,
              pollCount,
              startedAt,
              timeoutMs
            )
          }
          this.logUploadPackage('upload-job-target-ready', {
            actionId: context.actionId,
            longJobUuid,
            pollCount,
            state: longJob.state,
            hasJobResult: true
          })
          return normalizedTarget
        } catch (error) {
          if (!(error instanceof UploadPackageTargetNotReadyError)) {
            throw error
          }
          if (state === LongJobState.Succeeded) {
            throw new Error(
              `Upload package long job finished with incomplete upload target: ${error.message}`
            )
          }
          this.logUploadPackage('upload-job-target-not-ready', {
            actionId: context.actionId,
            longJobUuid,
            pollCount,
            state: longJob.state,
            reason: error.message
          })
          await this.sleepBeforeNextPoll(
            longJobUuid,
            lastState,
            pollCount,
            startedAt,
            deadline,
            timeoutMs
          )
          continue
        }
      }

      if (longJob.jobResult) {
        const result = this.parseJobResult(longJob.jobResult)
        result.realUuid = longJob.uuid
        this.logUploadPackage('upload-job-result-ready', {
          actionId: context.actionId,
          longJobUuid,
          pollCount,
          state: longJob.state,
          hasJobResult: true
        })
        return result
      }

      if (this.isTerminalLongJobState(longJob.state)) {
        throw new Error(
          `Upload package long job finished without jobResult: ${longJob.state ?? 'Unknown'}`
        )
      }

      await this.sleep(this.pollIntervalMs)
    }
  }

  private async resolvePollTimeoutMs(context: UploadPackageLongJobCallContext): Promise<number> {
    try {
      const response = await this.queryGlobalConfigAction.call(
        buildUploadTargetPollTimeoutQueryParams(),
        { sessionId: context.sessionId, actionId: context.actionId },
        false
      )
      const timeoutMs = resolveUploadTargetPollTimeoutMs(response.inventories)
      this.logUploadPackage('upload-job-poll-timeout-config', {
        actionId: context.actionId,
        timeoutMs
      })
      return timeoutMs
    } catch (error) {
      const timeoutMs = resolveUploadTargetPollTimeoutMs(undefined)
      this.logger?.warnJson({
        type: 'uploadPackage',
        stage: 'upload-job-poll-timeout-config-fallback',
        actionId: context.actionId,
        reason: this.getErrorMessage(error),
        timeoutMs
      })
      return timeoutMs
    }
  }

  private parseJobResult(jobResult: string): Record<string, any> {
    try {
      return JSON.parse(jobResult)
    } catch (error) {
      throw new Error(
        `Upload package long job returned invalid jobResult: ${this.getErrorMessage(error)}`
      )
    }
  }

  private isTerminalLongJobState(state?: string): boolean {
    if (!state) {
      return false
    }
    return ['FAILED', 'CANCELED', 'CANCELLED', 'SUCCESS', 'SUCCEEDED', 'COMPLETED'].includes(
      state.toUpperCase()
    )
  }

  private async sleepBeforeNextPoll(
    longJobUuid: string,
    lastState: string | undefined,
    pollCount: number,
    startedAt: number,
    deadline: number,
    timeoutMs: number
  ): Promise<void> {
    const remainingMs = deadline - Date.now()
    if (remainingMs <= 0) {
      throw this.createPollTimeoutError(longJobUuid, lastState, pollCount, startedAt, timeoutMs)
    }
    await this.sleep(Math.min(this.pollIntervalMs, remainingMs))
  }

  private createPollTimeoutError(
    longJobUuid: string,
    lastState: string | undefined,
    pollCount: number,
    startedAt: number,
    timeoutMs: number
  ): Error {
    return new Error(
      `Upload package long job polling timed out: apiId=${longJobUuid}, state=${lastState ?? 'Unknown'}, checks=${pollCount}, elapsedMs=${Math.max(0, Date.now() - startedAt)}, timeoutMs=${timeoutMs}`
    )
  }

  private sleep(ms: number): Promise<void> {
    if (ms <= 0) {
      return Promise.resolve()
    }
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  private toPositiveNumber(value: unknown, fallback: number): number {
    const numberValue = Number(value)
    return Number.isFinite(numberValue) && numberValue >= 0 ? numberValue : fallback
  }

  async customCall<TSubmission = unknown, TResult = UploadPackageLongJobCallResult>(
    actionName: string,
    jobName: string,
    jobData: string,
    jobId: string,
    url: string,
    resourceType: string,
    strategy: UploadPackageLongJobStrategy<TSubmission, TResult> = {}
  ): Promise<TResult> {
    const isUpload = url.indexOf('upload://') === 0
    let recordedLongJobUuid: string | undefined
    try {
      this.sessionId = (this._context as any).req.headers['x-session-id']
      await this.recordActionService.recordActionStart(jobData, jobId, actionName)
      await this.recordActionService.recordTaskStart(jobId, jobId)
      const actionInfo: ActionInfo = {
        taskId: jobId,
        actionId: jobId
      }
      const context: UploadPackageLongJobCallContext = {
        actionId: jobId,
        actionInfo,
        isLocalUpload: isUpload,
        sessionId: this.sessionId
      }
      const targetReadinessPolling = strategy.targetReadinessPolling !== false
      this.logUploadPackage('upload-job-start', {
        actionId: jobId,
        jobName,
        resourceType,
        isLocalUpload: isUpload,
        targetReadinessPolling
      })
      const pollTimeoutMs = isUpload
        ? (strategy.pollTimeoutMs ??
          (targetReadinessPolling
            ? await this.resolvePollTimeoutMs(context)
            : resolveUploadTargetPollTimeoutMs(undefined)))
        : 0
      const submission = strategy.submit
        ? await strategy.submit(context)
        : await this.submitDefaultLongJob<TSubmission>(
            jobName,
            jobData,
            actionInfo,
            strategy.systemTags
          )
      const submittedLongJobUuid = submission.longJobUuid
      if (!submittedLongJobUuid) {
        throw new Error('Upload package long job submit did not return uuid')
      }
      this.logUploadPackage('upload-job-submitted', {
        actionId: jobId,
        longJobUuid: submittedLongJobUuid,
        longJobQueryUuid: submission.longJobQueryUuid,
        isLocalUpload: isUpload,
        pollTimeoutMs
      })
      await this.record(jobName, jobData, jobId, submittedLongJobUuid, resourceType)
      recordedLongJobUuid = submittedLongJobUuid
      this.logUploadPackage('upload-job-recorded', {
        actionId: jobId,
        longJobUuid: submittedLongJobUuid,
        jobName,
        resourceType
      })

      let uploadResult: UploadPackageLongJobResolvedUpload | undefined
      if (isUpload) {
        const pollStartedAt = Date.now()
        const longJobQueryUuid = submission.longJobQueryUuid ?? submittedLongJobUuid
        const normalizeTarget =
          strategy.normalizeTarget ??
          ((jobResult: Record<string, any>) =>
            normalizeUploadPackageJobResult(jobResult, this.zqlService, {
              sessionId: context.sessionId,
              actionId: context.actionId
            }))
        const polledJobResult = await this.pollUploadLongJobResult(
          longJobQueryUuid,
          context,
          pollStartedAt,
          pollTimeoutMs,
          targetReadinessPolling,
          normalizeTarget
        )
        const jobResult = targetReadinessPolling
          ? polledJobResult
          : await normalizeTarget(polledJobResult, context)
        uploadResult = {
          jobResult,
          serializedJobResult: JSON.stringify(jobResult),
          transit: `${process.env.HOST}:${process.env.BASE_PORT}`
        }
      }

      if (strategy.complete) {
        return await strategy.complete({
          ...context,
          longJobUuid: submittedLongJobUuid,
          response: submission.response,
          uploadResult
        })
      }

      return {
        actionId: jobId,
        ...(uploadResult
          ? {
              jobResult: uploadResult.serializedJobResult,
              transit: uploadResult.transit
            }
          : {})
      } as TResult
    } catch (error) {
      const callerError = strategy.normalizeError?.(error, 'caller') ?? this.toError(error)
      const notificationError = strategy.normalizeError?.(error, 'notification') ?? callerError
      this.logUploadPackage('upload-job-failed', {
        actionId: jobId,
        longJobUuid: recordedLongJobUuid,
        jobName,
        resourceType,
        isLocalUpload: isUpload,
        reason: this.getErrorMessage(callerError)
      })
      await Promise.allSettled([
        this.markActionAndTaskFailed(jobId),
        this.markRecordedLongJobFailed(recordedLongJobUuid)
      ])
      this.notifyFailure(jobId, resourceType, notificationError)
      throw callerError
    }
  }

  private async submitDefaultLongJob<TSubmission>(
    jobName: string,
    jobData: string,
    actionInfo: ActionInfo,
    systemTags?: string[]
  ): Promise<UploadPackageLongJobSubmission<TSubmission>> {
    const param: SubmitLongJobActionParam = {
      jobName,
      jobData,
      ...(systemTags ? { systemTags } : {})
    }
    const response = await this.submitLongJobAction.call(param, actionInfo)
    const longJobUuid = response.inventory?.uuid ?? response.inventory?.apiId
    if (!longJobUuid) {
      throw new Error('Upload package long job submit did not return uuid')
    }
    return {
      longJobUuid,
      longJobQueryUuid: response.inventory?.apiId,
      response: response as TSubmission
    }
  }
}
