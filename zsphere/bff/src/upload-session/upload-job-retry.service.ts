import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'

import { ZQLService } from '@/api/zstack/base/zql-query'
import { CleanSoftwarePackageAction } from '@/api/zstack/CleanSoftwarePackageAction'
import { CleanUpgradeSoftwarePackageAction } from '@/api/zstack/CleanUpgradeSoftwarePackageAction'
import { QueryGlobalConfigAction } from '@/api/zstack/QueryGlobalConfigAction'
import { QueryLongJobAction } from '@/api/zstack/QueryLongJobAction'
import { SubmitLongJobAction, SubmitLongJobActionParam } from '@/api/zstack/SubmitLongJobAction'
import { LongJobState } from '@/common/enum'
import { Logger } from '@/common/logger/logger.decorator'
import type { ZSLoggerService } from '@/common/logger/logger.service'
import { normalizeLongJobState } from '@/common/long-job/long-job-state'
import { RecordActionService } from '@/common/record-action/record-action.service'
import { buildSoftwarePackageUploadSystemTags } from '@/common/upload-package/software-package-upload-system-tags'
import { normalizeUploadPackageJobResult } from '@/common/upload-package/upload-package-target'
import { UploadPackageTargetNotReadyError } from '@/common/upload-package/upload-package-target-not-ready.error'
import {
  buildUploadTargetPollTimeoutQueryParams,
  resolveUploadTargetPollTimeoutMs
} from '@/common/upload-package/upload-target-poll-timeout'
import { ZsLongJob } from '@/model/zs-long-job.model'
import { genUuid } from '@/utils'

import { UploadSessionPolicyRegistry } from './upload-session-policy.registry'
import type { UploadJobRetryResult, UploadSessionDto } from './upload-session.service'

type UploadJobResultRecord = Record<string, unknown>
export class UploadJobAssociationError extends Error {
  constructor(readonly longJobUuid: string, readonly persistenceError: unknown) {
    super(
      `Submitted upload long job ${longJobUuid} could not be associated: ${
        persistenceError instanceof Error ? persistenceError.message : String(persistenceError)
      }`
    )
  }
}

const DEFAULT_UPLOAD_RETRY_POLL_INTERVAL_MS = 1000
const PACKAGE_TARGET_POLL_UPLOAD_TYPES = new Set<UploadSessionDto['uploadType']>([
  'storagePackage',
  'migrationServicePackage'
])

@Injectable()
export class UploadJobRetryService {
  constructor(
    private readonly submitLongJobAction: SubmitLongJobAction,
    private readonly recordActionService: RecordActionService,
    @InjectModel(ZsLongJob)
    private readonly zsLongJobModel: typeof ZsLongJob
  ) {}

  @Logger(UploadJobRetryService.name)
  private readonly logger?: ZSLoggerService

  @Inject()
  private readonly queryLongJobAction?: QueryLongJobAction

  @Inject()
  private readonly queryGlobalConfigAction?: QueryGlobalConfigAction

  @Inject()
  private readonly cleanSoftwarePackageAction?: CleanSoftwarePackageAction

  @Inject()
  private readonly cleanUpgradeSoftwarePackageAction?: CleanUpgradeSoftwarePackageAction

  @Inject()
  private readonly zqlService?: ZQLService

  @Inject()
  private readonly uploadSessionPolicyRegistry?: UploadSessionPolicyRegistry

  async recreateUploadJob(
    session: UploadSessionDto,
    onSubmitted: (longJobUuid: string) => Promise<void>
  ): Promise<UploadJobRetryResult> {
    const policy = this.uploadSessionPolicyRegistry?.resolve(session.uploadType)
    if (policy?.failedLongJobHandling === 'terminal') {
      this.logUploadResume('retry-job-recreate-refused', {
        oldLongJobUuid: session.longJobUuid,
        uploadType: session.uploadType,
        status: session.status,
        reason: policy.failedLongJobLogReason ?? 'upload-type-does-not-recreate-failed-job'
      })
      throw new BadRequestException(
        policy.recreateJobRejectedMessage ??
          `Upload type ${session.uploadType} does not recreate failed jobs`
      )
    }

    if (!session.sessionId || !session.jobName || !session.jobData) {
      this.logUploadResume('retry-job-recreate-refused', {
        oldLongJobUuid: session.longJobUuid,
        uploadType: session.uploadType,
        status: session.status,
        hasSessionId: Boolean(session.sessionId),
        hasJobName: Boolean(session.jobName),
        hasJobData: Boolean(session.jobData)
      })
      throw new BadRequestException('Upload session is missing original long job payload')
    }

    const actionId = genUuid()
    const pollTimeoutMs = PACKAGE_TARGET_POLL_UPLOAD_TYPES.has(session.uploadType)
      ? await this.resolveRetryPollTimeoutMs(session, actionId)
      : undefined
    const actionName = session.actionName ?? session.jobName
    const resourceType = session.resourceType ?? this.getDefaultResourceType(session.uploadType)
    const param: SubmitLongJobActionParam = {
      jobName: session.jobName,
      jobData: session.jobData,
      systemTags: this.getUploadSystemTags(session)
    }
    const req = {
      headers: {
        'x-session-id': session.sessionId,
        'x-job-id': actionId
      }
    }

    this.logUploadResume('retry-job-submit', {
      oldLongJobUuid: session.longJobUuid,
      actionId,
      jobName: session.jobName,
      actionName,
      resourceType,
      uploadType: session.uploadType,
      status: session.status,
      retryCount: session.retryCount,
      maxRetryCount: session.maxRetryCount,
      rootSessionId: session.rootSessionId,
      replacedFromLongJobUuid: session.replacedFromLongJobUuid,
      previousLongJobUuid: session.previousLongJobUuid,
      systemTagCount: param.systemTags.length
    })

    await this.recordActionService.recordActionStart(session.jobData, actionId, actionName, { req })
    await this.recordActionService.recordTaskStart(actionId, actionId)

    try {
      await this.cleanPreviousMigrationPackageArtifact(session, actionId)

      this.logUploadResume('retry-job-submit-http-request', {
        oldLongJobUuid: session.longJobUuid,
        actionId,
        requestUrl: this.getMnApiUrl('/longjobs'),
        jobName: param.jobName,
        systemTagCount: param.systemTags.length
      })
      const resp = await this.submitLongJobAction.call(
        param,
        {
          sessionId: session.sessionId,
          taskId: actionId,
          actionId
        },
        true
      )
      this.logUploadResume('retry-job-submit-http-response', {
        oldLongJobUuid: session.longJobUuid,
        actionId,
        longJobUuid: resp.inventory?.uuid,
        apiId: resp.inventory?.apiId,
        state: resp.inventory?.state,
        hasJobResult: Boolean(resp.inventory?.jobResult)
      })
      const longJobUuid = resp.inventory?.uuid

      this.logUploadResume('retry-job-submit-result', {
        oldLongJobUuid: session.longJobUuid,
        actionId,
        newLongJobUuid: longJobUuid,
        inventoryState: resp.inventory?.state,
        hasUuid: Boolean(longJobUuid)
      })

      if (!longJobUuid) {
        throw new UploadJobAssociationError(
          resp.inventory?.apiId ?? 'unknown',
          new BadRequestException('Recreated upload long job did not return uuid')
        )
      }
      try {
        await this.zsLongJobModel.create({
          longJobUuid,
          clientJobUuid: actionId,
          jobName: session.jobName,
          resourceType,
          data: session.jobData,
          progress: 0,
          state: 'RUNNING',
          userId: session.userUuid,
          createDate: new Date(),
          lastOpDate: new Date()
        } as ZsLongJob)
        await onSubmitted(longJobUuid)
      } catch (error) {
        throw new UploadJobAssociationError(longJobUuid, error)
      }

      // Target discovery errors leave the submitted action running and its identity persisted.
      return this.resolveRecreatedUploadTarget(resp, session, longJobUuid, actionId, pollTimeoutMs)
    } catch (error) {
      this.logUploadResume('retry-job-submit-failed', {
        oldLongJobUuid: session.longJobUuid,
        actionId,
        jobName: session.jobName,
        errorReason: this.stringifyLogError(error)
      })
      await this.recordActionService.recordActionFailed(actionId)
      await this.recordActionService.recordTaskFailed(actionId)
      throw error
    }
  }

  async resumeUploadJobTarget(session: UploadSessionDto): Promise<UploadJobRetryResult> {
    const longJob = await this.zsLongJobModel.findOne({
      where: { longJobUuid: session.longJobUuid }
    })
    if (!longJob?.clientJobUuid) {
      throw new BadRequestException('Recreated upload long job is missing its task association')
    }
    const pollTimeoutMs = PACKAGE_TARGET_POLL_UPLOAD_TYPES.has(session.uploadType)
      ? await this.resolveRetryPollTimeoutMs(session, longJob.clientJobUuid)
      : undefined
    return this.resolveRecreatedUploadTarget(
      {},
      session,
      session.longJobUuid,
      longJob.clientJobUuid,
      pollTimeoutMs
    )
  }

  private getUploadSystemTags(session: UploadSessionDto): string[] {
    if (session.uploadType === 'image') {
      return [`uploadImage::${session.hash}`]
    }
    return buildSoftwarePackageUploadSystemTags(session.hash)
  }

  private getDefaultResourceType(uploadType: UploadSessionDto['uploadType']): string {
    if (uploadType === 'image') {
      return 'Image'
    }
    if (uploadType === 'migrationServicePackage') {
      return 'MigrationService'
    }
    return 'ThirdPartyStorage'
  }

  private async cleanPreviousMigrationPackageArtifact(
    session: UploadSessionDto,
    actionId: string
  ): Promise<void> {
    if (session.uploadType !== 'migrationServicePackage') {
      return
    }

    const artifactUuid = this.toStringValue(session.artifactUuid)
    if (!artifactUuid) {
      this.logUploadResume('retry-job-clean-previous-package-skipped', {
        oldLongJobUuid: session.longJobUuid,
        reason: 'missing-artifact-uuid'
      })
      return
    }

    const cleanupAction = session.jobName === 'APIUploadAndExecuteSoftwareUpgradePackageMsg'
      ? this.cleanUpgradeSoftwarePackageAction
      : this.cleanSoftwarePackageAction
    if (!cleanupAction) {
      throw new BadRequestException('Software package cleanup service is unavailable')
    }

    this.logUploadResume('retry-job-clean-previous-package-start', {
      oldLongJobUuid: session.longJobUuid,
      artifactUuid
    })

    try {
      await cleanupAction.call(
        { uuid: artifactUuid },
        {
          sessionId: session.sessionId,
          taskId: actionId,
          actionId
        },
        true
      )
    } catch (error) {
      if (!this.isMissingSoftwarePackageError(error)) {
        throw error
      }
      this.logUploadResume('retry-job-clean-previous-package-skipped', {
        oldLongJobUuid: session.longJobUuid,
        artifactUuid,
        reason: 'previous-artifact-missing'
      })
      return
    }

    this.logUploadResume('retry-job-clean-previous-package-success', {
      oldLongJobUuid: session.longJobUuid,
      artifactUuid
    })
  }

  private async resolveRecreatedUploadTarget(
    response: unknown,
    session: UploadSessionDto,
    longJobUuid: string,
    actionId: string,
    pollTimeoutMs?: number
  ): Promise<UploadJobRetryResult> {
    const submitTarget = this.resolveUploadTarget(response, session.uploadType)
    if (submitTarget.artifactUuid && submitTarget.uploadUrl) {
      return {
        longJobUuid,
        ...submitTarget
      }
    }

    const polledJobResult = await this.pollUploadLongJobResult(
      longJobUuid,
      session.sessionId,
      pollTimeoutMs,
      session.uploadType,
      actionId
    )
    const polledTarget = this.resolveUploadTarget(polledJobResult, session.uploadType)
    const artifactUuid = polledTarget.artifactUuid ?? submitTarget.artifactUuid
    const uploadUrl = polledTarget.uploadUrl ?? submitTarget.uploadUrl
    if (!artifactUuid || !uploadUrl) {
      throw new BadRequestException('Recreated upload long job did not return upload target')
    }

    return { longJobUuid, artifactUuid, uploadUrl }
  }

  private async pollUploadLongJobResult(
    longJobUuid: string,
    sessionId: string,
    timeoutMs: number | undefined,
    uploadType: UploadSessionDto['uploadType'],
    actionId: string
  ): Promise<UploadJobResultRecord> {
    if (!this.queryLongJobAction) {
      throw new BadRequestException('Long job query service is unavailable')
    }

    const startedAt = Date.now()
    const deadline = timeoutMs === undefined ? undefined : startedAt + timeoutMs
    let pollCount = 0
    let lastState: string | undefined

    while (true) {
      if (
        deadline !== undefined &&
        timeoutMs !== undefined &&
        pollCount > 0 &&
        Date.now() >= deadline
      ) {
        throw this.createPollTimeoutError(longJobUuid, lastState, pollCount, startedAt, timeoutMs)
      }

      pollCount += 1
      const requestBody = { conditions: [{ key: 'uuid', value: longJobUuid }] }
      this.logUploadResume('retry-job-poll-http-request', {
        longJobUuid,
        pollCount,
        requestUrl: this.getMnApiUrl(`/longjobs?q=uuid=${encodeURIComponent(longJobUuid)}`)
      })
      const longJobResp = await this.queryLongJobAction.call(requestBody, { sessionId }, false)
      if (deadline !== undefined && timeoutMs !== undefined && Date.now() > deadline) {
        throw this.createPollTimeoutError(longJobUuid, lastState, pollCount, startedAt, timeoutMs)
      }
      const longJob = longJobResp.inventories?.[0]
      lastState = longJob?.state ?? lastState

      this.logUploadResume('retry-job-poll', {
        longJobUuid,
        pollCount,
        state: lastState,
        found: Boolean(longJob),
        hasJobResult: Boolean(longJob?.jobResult)
      })

      if (!longJob) {
        await this.waitForNextPollOrThrow(
          longJobUuid,
          lastState,
          pollCount,
          startedAt,
          deadline,
          timeoutMs
        )
        continue
      }

      if (uploadType === 'image') {
        if (longJob.jobResult) {
          const resultRecord = this.tryParseJobResult(longJob.jobResult) ?? {}
          resultRecord.realUuid = longJob.uuid
          if (deadline !== undefined && timeoutMs !== undefined && Date.now() > deadline) {
            throw this.createPollTimeoutError(
              longJobUuid,
              lastState,
              pollCount,
              startedAt,
              timeoutMs
            )
          }
          return resultRecord
        }

        if (this.isTerminalLongJobState(longJob.state)) {
          throw new BadRequestException(
            `Recreated upload long job finished without jobResult: ${longJob.state ?? 'Unknown'}`
          )
        }

        await this.waitForNextPollOrThrow(
          longJobUuid,
          lastState,
          pollCount,
          startedAt,
          deadline,
          timeoutMs
        )
        continue
      }

      const state = normalizeLongJobState(longJob.state)
      if (state === LongJobState.Waiting) {
        await this.waitForNextPollOrThrow(
          longJobUuid,
          lastState,
          pollCount,
          startedAt,
          deadline,
          timeoutMs
        )
        continue
      }
      const isRunning = state === LongJobState.Running
      const isSucceeded = state === LongJobState.Succeeded
      if (!isRunning && !isSucceeded) {
        throw new BadRequestException(
          `Recreated upload long job cannot provide upload target in state: ${longJob.state ?? 'Unknown'}`
        )
      }

      if (!longJob.jobResult) {
        if (isSucceeded) {
          throw new BadRequestException(
            `Recreated upload long job finished without jobResult: ${LongJobState.Succeeded}`
          )
        }
        await this.waitForNextPollOrThrow(
          longJobUuid,
          lastState,
          pollCount,
          startedAt,
          deadline,
          timeoutMs
        )
        continue
      }

      const resultRecord = this.parseRequiredJobResult(longJob.jobResult)
      resultRecord.realUuid = longJob.uuid
      try {
        await normalizeUploadPackageJobResult(resultRecord, this.zqlService!, {
          sessionId,
          actionId
        })
      } catch (error) {
        if (!(error instanceof UploadPackageTargetNotReadyError) || !isRunning) {
          throw error
        }
        await this.waitForNextPollOrThrow(
          longJobUuid,
          lastState,
          pollCount,
          startedAt,
          deadline,
          timeoutMs
        )
        continue
      }

      if (deadline !== undefined && timeoutMs !== undefined && Date.now() > deadline) {
        throw this.createPollTimeoutError(longJobUuid, lastState, pollCount, startedAt, timeoutMs)
      }
      return resultRecord
    }
  }

  private resolveUploadTarget(
    response: unknown,
    uploadType: UploadSessionDto['uploadType']
  ): Pick<UploadJobRetryResult, 'artifactUuid' | 'uploadUrl'> {
    const records = this.collectUploadTargetRecords(response)
    const uploadUrl = records
      .map(record => this.getUploadUrl(record, uploadType))
      .find((value): value is string => Boolean(value))
    const artifactUuid = records
      .map(record => this.getArtifactUuid(record, uploadType))
      .find((value): value is string => Boolean(value))

    return {
      ...(artifactUuid ? { artifactUuid } : {}),
      ...(uploadUrl ? { uploadUrl } : {})
    }
  }

  private collectUploadTargetRecords(value: unknown): UploadJobResultRecord[] {
    const record = this.asRecord(value)
    if (!record) {
      return []
    }

    const records: UploadJobResultRecord[] = []
    const jobResult = this.tryParseJobResult(record.jobResult)
    records.push(...this.collectUploadTargetRecords(jobResult))
    records.push(...this.collectUploadTargetRecords(record.inventory))

    const backupStorageRefs = Array.isArray(record.backupStorageRefs)
      ? record.backupStorageRefs
      : undefined
    backupStorageRefs?.forEach(item => {
      records.push(...this.collectUploadTargetRecords(item))
    })

    const existingJobDetails = Array.isArray(record.existingJobDetails)
      ? record.existingJobDetails
      : undefined
    existingJobDetails?.forEach(item => {
      records.push(...this.collectUploadTargetRecords(item))
    })

    records.push(record)

    return records
  }

  private parseRequiredJobResult(value: unknown): UploadJobResultRecord {
    if (typeof value !== 'string' || !value) {
      throw new BadRequestException('Recreated upload long job returned an invalid jobResult')
    }
    try {
      const parsed = JSON.parse(value)
      const resultRecord = this.asRecord(parsed)
      if (!resultRecord) {
        throw new BadRequestException('Recreated upload long job returned an invalid jobResult')
      }
      return resultRecord
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error
      }
      throw new BadRequestException('Recreated upload long job returned an invalid jobResult')
    }
  }

  private tryParseJobResult(value: unknown): UploadJobResultRecord | undefined {
    if (typeof value !== 'string' || !value) {
      return undefined
    }
    try {
      return this.asRecord(JSON.parse(value))
    } catch {
      return undefined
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

  private getUploadUrl(
    record: UploadJobResultRecord,
    uploadType: UploadSessionDto['uploadType']
  ): string | undefined {
    const preferredKey = uploadType === 'image' ? 'imageUploadUrl' : 'softwarePackageUploadUrl'
    return (
      this.toStringValue(record[preferredKey]) ??
      (uploadType === 'image' ? undefined : this.toStringValue(record.uploadFileUrl)) ??
      this.toStringValue(record.uploadUrl) ??
      (uploadType === 'image' ? this.toStringValue(record.installPath) : undefined)
    )
  }

  private getArtifactUuid(
    record: UploadJobResultRecord,
    uploadType: UploadSessionDto['uploadType']
  ): string | undefined {
    const preferredKey = uploadType === 'image' ? 'imageUuid' : 'softwarePackageUuid'
    return (
      this.toStringValue(record[preferredKey]) ??
      this.toStringValue(record.artifactUuid) ??
      (this.isLongJobRecord(record) ? undefined : this.toStringValue(record.uuid))
    )
  }

  private isLongJobRecord(record: UploadJobResultRecord): boolean {
    return Boolean(record.apiId || record.jobName || record.jobData || record.jobResult)
  }

  private asRecord(value: unknown): UploadJobResultRecord | undefined {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as UploadJobResultRecord
    }
    return undefined
  }

  private toStringValue(value: unknown): string | undefined {
    return typeof value === 'string' && value ? value : undefined
  }

  private get retryPollIntervalMs(): number {
    return this.toPositiveNumber(
      process.env.ZSV_UPLOAD_PACKAGE_LONG_JOB_POLL_INTERVAL_MS,
      DEFAULT_UPLOAD_RETRY_POLL_INTERVAL_MS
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

  private async resolveRetryPollTimeoutMs(
    session: UploadSessionDto,
    actionId: string
  ): Promise<number> {
    let inventories: unknown
    try {
      if (!this.queryGlobalConfigAction) {
        throw new Error('Global config query service is unavailable')
      }
      const response = await this.queryGlobalConfigAction.call(
        buildUploadTargetPollTimeoutQueryParams(),
        { sessionId: session.sessionId, actionId },
        false
      )
      inventories = response.inventories
    } catch (error) {
      this.logger?.warnJson({
        type: 'uploadResume',
        stage: 'retry-job-poll-timeout-config-fallback',
        oldLongJobUuid: session.longJobUuid,
        actionId,
        uploadType: session.uploadType,
        errorReason: this.stringifyLogError(error)
      })
    }

    return resolveUploadTargetPollTimeoutMs(inventories)
  }

  private async waitForNextPollOrThrow(
    longJobUuid: string,
    lastState: string | undefined,
    pollCount: number,
    startedAt: number,
    deadline: number | undefined,
    timeoutMs: number | undefined
  ): Promise<void> {
    if (deadline === undefined || timeoutMs === undefined) {
      await this.sleep(this.retryPollIntervalMs)
      return
    }

    const remainingMs = deadline - Date.now()
    if (remainingMs <= 0) {
      throw this.createPollTimeoutError(longJobUuid, lastState, pollCount, startedAt, timeoutMs)
    }
    await this.sleep(Math.min(this.retryPollIntervalMs, remainingMs))
  }

  private createPollTimeoutError(
    longJobUuid: string,
    lastState: string | undefined,
    pollCount: number,
    startedAt: number,
    timeoutMs: number
  ): BadRequestException {
    return new BadRequestException(
      `Recreated upload long job ${longJobUuid} polling timed out in state ${
        lastState ?? 'Missing'
      } after ${pollCount} checks, ${Math.max(0, Date.now() - startedAt)}ms elapsed, timeout ${
        timeoutMs
      }ms`
    )
  }

  private isMissingSoftwarePackageError(error: unknown): boolean {
    const errorRecord = this.asRecord(error)
    const nestedError = this.asRecord(errorRecord?.error)
    const response = this.asRecord(errorRecord?.response)
    const responseData = this.asRecord(response?.data)
    const responseError = this.asRecord(responseData?.error)
    const status = Number(errorRecord?.status ?? response?.status)
    const code =
      this.toStringValue(errorRecord?.code) ??
      this.toStringValue(nestedError?.code) ??
      this.toStringValue(responseError?.code)
    const errorText = this.stringifyErrorForMatch(error).toLowerCase()

    return (
      status === 404 ||
      code === 'SYS.1003' ||
      errorText.includes('not found') ||
      errorText.includes('does not exist') ||
      errorText.includes('not exist') ||
      errorText.includes('不存在') ||
      errorText.includes('未找到')
    )
  }

  private stringifyErrorForMatch(error: unknown): string {
    if (error instanceof Error) {
      return error.message
    }
    if (typeof error === 'string') {
      return error
    }
    try {
      return JSON.stringify(error)
    } catch {
      return String(error)
    }
  }

  private getMnApiUrl(apiPath: string): string {
    const baseUrl = process.env.ZS_MN_SERVER || ''
    const normalizedPath = apiPath.startsWith('/') ? apiPath.slice(1) : apiPath
    return `${baseUrl}/zstack/v1/${normalizedPath}`
  }

  private stringifyLogError(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message.slice(0, 500)
    }
    if (typeof error === 'string' && error) {
      return error.slice(0, 500)
    }
    return 'Failed to recreate upload job'
  }

  private logUploadResume(stage: string, payload: Record<string, unknown>): void {
    this.logger?.debugJson({
      type: 'uploadResume',
      stage,
      ...payload
    })
  }
}
