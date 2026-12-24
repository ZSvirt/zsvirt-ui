import {
  BadRequestException,
  ConflictException,
  GoneException,
  Inject,
  Injectable
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Op } from 'sequelize'

import { Logger } from '@/common/logger/logger.decorator'
import type { ZSLoggerService } from '@/common/logger/logger.service'
import { ZsResumableUploadSession } from '@/model/resumable-upload-session.model'
import { ZsAction } from '@/model/zs-action.model'
import { ZsLongJob } from '@/model/zs-long-job.model'
import { ZsSession } from '@/model/zs-session.model'

import { UploadJobAssociationError, UploadJobRetryService } from './upload-job-retry.service'
import { UploadOffsetResolverService } from './upload-offset-resolver.service'
import { UploadSessionPolicy, UploadSessionPolicyRegistry } from './upload-session-policy.registry'

export type UploadSessionType =
  | 'image'
  | 'storagePackage'
  | 'migrationServicePackage'
  | 'platformServicePackage'

export type UploadSessionStatus =
  | 'UPLOADING'
  | 'WAITING_FOR_FILE_CHECK'
  | 'RETRY_WAITING'
  | 'RETRYING'
  | 'RETRY_READY'
  | 'WAITING_FOR_FILE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELED'
  | 'RETRY_EXHAUSTED'
  | 'EXPIRED'

export type UploadSessionPauseReason = 'USER'

export interface RegisterUploadSessionPayload {
  uploadType: UploadSessionType
  hash: string
  fileName?: string
  fileSize?: number
  lastModified?: number
  longJobUuid: string
  artifactUuid?: string
  uploadUrl?: string
  offset?: number
  status?: UploadSessionStatus
  pauseReason?: UploadSessionPauseReason | string | null
  errorReason?: string
  jobName?: string
  jobData?: string
  actionName?: string
  resourceType?: string
  retryCount?: number
  maxRetryCount?: number
  nextRetryAt?: string | Date
  lastRetryAt?: string | Date
  retryStatus?: UploadSessionStatus | string
  fileAvailable?: boolean
  fileAvailableUntil?: string | Date
  rootSessionId?: string
  replacedFromLongJobUuid?: string
  previousLongJobUuid?: string
  retryOwner?: string
  retryLockedUntil?: string | Date
  expiresAt?: string | Date
}

export interface UpdateUploadSessionPayload {
  longJobUuid?: string
  offset?: number
  status?: UploadSessionStatus
  pauseReason?: UploadSessionPauseReason | string | null
  uploadUrl?: string | null
  artifactUuid?: string | null
  errorReason?: string
  jobName?: string
  jobData?: string
  actionName?: string
  resourceType?: string
  retryCount?: number
  maxRetryCount?: number
  nextRetryAt?: string | Date | null
  lastRetryAt?: string | Date | null
  retryStatus?: UploadSessionStatus | string
  fileAvailable?: boolean
  fileAvailableUntil?: string | Date | null
  rootSessionId?: string
  replacedFromLongJobUuid?: string
  previousLongJobUuid?: string
  retryOwner?: string | null
  retryLockedUntil?: string | Date | null
  expiresAt?: string | Date
}

export interface UpdateUploadFileAvailabilityPayload {
  fileAvailable: boolean
}

export interface UploadSessionDto extends RegisterUploadSessionPayload {
  sessionId?: string
  userUuid?: string
  accountUuid?: string
  actionId?: string
  status: UploadSessionStatus
  offset: number
  resumable: boolean
  createDate?: Date
  lastOpDate?: Date
  jobName?: string
  jobData?: string
  actionName?: string
  resourceType?: string
  retryCount?: number
  maxRetryCount?: number
  nextRetryAt?: Date
  lastRetryAt?: Date
  retryStatus?: string
  fileAvailable?: boolean
  fileAvailableUntil?: Date
  rootSessionId?: string
  replacedFromLongJobUuid?: string
  previousLongJobUuid?: string
  retryOwner?: string
  retryLockedUntil?: Date
  pauseReason?: string
  longJobState?: string
  shouldResumeLongJob?: boolean
  shouldRefreshOperationLog?: boolean
}

interface UploadSessionOwner {
  sessionId: string
  userUuid?: string
  accountUuid?: string
}

export interface UploadJobRetryResult {
  longJobUuid: string
  artifactUuid?: string
  uploadUrl?: string
}

export interface UploadJobRetryServiceLike {
  recreateUploadJob(
    session: UploadSessionDto,
    onSubmitted: (longJobUuid: string) => Promise<void>
  ): Promise<UploadJobRetryResult>
  resumeUploadJobTarget(session: UploadSessionDto): Promise<UploadJobRetryResult>
}

export interface ResolveUploadTargetOptions {
  uploadTypes?: UploadSessionType[]
}

export interface ResolvedUploadTarget {
  longJobUuid: string
  uploadType: UploadSessionType
  uploadUrl: string
  artifactUuid?: string
  fileSize?: number
}

export interface AcknowledgeUploadChunkPayload {
  start: number
  end: number
}

type UploadSessionUpdateData = Partial<
  Pick<
    ZsResumableUploadSession,
    | 'longJobUuid'
    | 'offset'
    | 'status'
    | 'pauseReason'
    | 'uploadUrl'
    | 'artifactUuid'
    | 'errorReason'
    | 'jobName'
    | 'jobData'
    | 'actionName'
    | 'resourceType'
    | 'retryCount'
    | 'maxRetryCount'
    | 'nextRetryAt'
    | 'lastRetryAt'
    | 'retryStatus'
    | 'fileAvailable'
    | 'fileAvailableUntil'
    | 'rootSessionId'
    | 'replacedFromLongJobUuid'
    | 'previousLongJobUuid'
    | 'retryOwner'
    | 'retryLockedUntil'
    | 'expiresAt'
  >
> & {
  lastOpDate: Date
}

const RESUMABLE_UPLOAD_SESSION_STATUSES: UploadSessionStatus[] = [
  'UPLOADING',
  'WAITING_FOR_FILE_CHECK',
  'RETRY_WAITING',
  'RETRYING',
  'RETRY_READY',
  'WAITING_FOR_FILE',
  'PAUSED',
  'RETRY_EXHAUSTED'
]

const TERMINAL_UPLOAD_SESSION_STATUSES: UploadSessionStatus[] = [
  'COMPLETED',
  'FAILED',
  'CANCELED',
  'EXPIRED'
]

const UPLOAD_SESSION_TTL = 72 * 60 * 60 * 1000
const STALE_UPLOADING_SESSION_DURATION = 30 * 60 * 1000
const FILE_AVAILABLE_HEARTBEAT_TTL = 2 * 60 * 1000
const RETRY_LOCK_DURATION = 5 * 60 * 1000
const DEFAULT_TERMINAL_SESSION_RETENTION = 7 * 24 * 60 * 60 * 1000
const FAILED_SESSION_RETENTION = 30 * 24 * 60 * 60 * 1000
export const UPLOAD_JOB_RETRY_DELAYS = [
  3 * 60 * 1000,
  5 * 60 * 1000,
  10 * 60 * 1000,
  15 * 60 * 1000,
  30 * 60 * 1000
]
const DEFAULT_MAX_RETRY_COUNT = UPLOAD_JOB_RETRY_DELAYS.length
const TERMINAL_LONG_JOB_STATUS_MAP: Record<string, UploadSessionStatus> = {
  SUCCESS: 'COMPLETED',
  SUCCEEDED: 'COMPLETED',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELED: 'CANCELED',
  CANCELLED: 'CANCELED'
}
const SUSPENDED_LONG_JOB_STATUSES = ['SUSPENDED']
const CANCELING_LONG_JOB_STATUSES = ['CANCELING']
const ACTION_SUSPENDED_STATUS = 'Suspended'
const FILE_AVAILABLE_RETRY_SCHEDULING_STATUSES: UploadSessionStatus[] = [
  'WAITING_FOR_FILE_CHECK',
  'RETRY_WAITING'
]
const FAILED_LONG_JOB_FILE_CHECK_STATUSES: UploadSessionStatus[] = ['UPLOADING', 'RETRY_READY']
const FAILED_LONG_JOB_RETRY_ORCHESTRATION_STATUSES: UploadSessionStatus[] = [
  'WAITING_FOR_FILE_CHECK',
  'RETRY_WAITING',
  'RETRYING',
  'RETRY_READY',
  'WAITING_FOR_FILE',
  'PAUSED',
  'RETRY_EXHAUSTED'
]

export const getUploadJobRetryDelayMs = (retryCount = 0): number =>
  UPLOAD_JOB_RETRY_DELAYS[Math.min(Math.max(retryCount, 0), UPLOAD_JOB_RETRY_DELAYS.length - 1)]

@Injectable()
export class UploadSessionService {
  @InjectModel(ZsResumableUploadSession)
  private readonly uploadSessionModel: typeof ZsResumableUploadSession

  @InjectModel(ZsSession)
  private readonly zsSessionModel: typeof ZsSession

  @InjectModel(ZsLongJob)
  private readonly zsLongJobModel: typeof ZsLongJob

  @InjectModel(ZsAction)
  private readonly zsActionModel: typeof ZsAction

  @Inject()
  private readonly uploadOffsetResolver?: UploadOffsetResolverService

  @Inject()
  private readonly uploadJobRetryService?: UploadJobRetryService

  @Inject()
  private readonly uploadSessionPolicyRegistry?: UploadSessionPolicyRegistry

  @Logger(UploadSessionService.name)
  private readonly logger?: ZSLoggerService

  private readonly acknowledgedChunkRanges = new Map<
    string,
    Array<{ start: number; end: number }>
  >()

  async register(
    sessionId: string,
    payload: RegisterUploadSessionPayload
  ): Promise<UploadSessionDto> {
    const owner = await this.resolveOwner(sessionId)
    const now = new Date()
    const expiresAt =
      this.resolveDate(payload.expiresAt) ?? new Date(now.getTime() + UPLOAD_SESSION_TTL)
    const status = payload.status ?? 'UPLOADING'
    const data = {
      sessionId: owner.sessionId,
      userUuid: owner.userUuid,
      accountUuid: owner.accountUuid,
      uploadType: payload.uploadType,
      hash: payload.hash,
      fileName: payload.fileName,
      fileSize: payload.fileSize,
      lastModified: payload.lastModified,
      longJobUuid: payload.longJobUuid,
      artifactUuid: payload.artifactUuid,
      uploadUrl: payload.uploadUrl,
      offset: payload.offset ?? 0,
      status,
      pauseReason: payload.pauseReason ?? (status === 'PAUSED' ? 'USER' : null),
      errorReason: payload.errorReason,
      jobName: payload.jobName,
      jobData: payload.jobData,
      actionName: payload.actionName,
      resourceType: payload.resourceType,
      retryCount: payload.retryCount ?? 0,
      maxRetryCount: payload.maxRetryCount ?? DEFAULT_MAX_RETRY_COUNT,
      nextRetryAt: this.resolveNullableDate(payload.nextRetryAt),
      lastRetryAt: this.resolveNullableDate(payload.lastRetryAt),
      retryStatus: payload.retryStatus,
      fileAvailable: payload.fileAvailable ?? false,
      fileAvailableUntil: this.resolveNullableDate(payload.fileAvailableUntil),
      rootSessionId: payload.rootSessionId ?? payload.longJobUuid,
      replacedFromLongJobUuid: payload.replacedFromLongJobUuid,
      previousLongJobUuid: payload.previousLongJobUuid,
      retryOwner: payload.retryOwner,
      retryLockedUntil: this.resolveNullableDate(payload.retryLockedUntil),
      expiresAt,
      lastOpDate: now
    }

    this.logUploadResume('session-register', {
      longJobUuid: payload.longJobUuid,
      uploadType: payload.uploadType,
      jobName: payload.jobName,
      status: data.status,
      rootSessionId: data.rootSessionId,
      retryCount: data.retryCount,
      maxRetryCount: data.maxRetryCount,
      hasJobData: Boolean(payload.jobData),
      hasUploadUrl: Boolean(payload.uploadUrl),
      hasOwner: Boolean(owner.userUuid)
    })

    const existing = await this.uploadSessionModel.findOne({
      where: { longJobUuid: payload.longJobUuid, ...this.getOwnerWhere(owner) }
    })

    if (existing) {
      await existing.update(data)
      return this.toDto(existing)
    }

    const created = await this.uploadSessionModel.create({
      ...data,
      createDate: now
    } as ZsResumableUploadSession)
    return this.toDto(created)
  }

  async listResumable(sessionId: string): Promise<UploadSessionDto[]> {
    const owner = await this.resolveOwner(sessionId)
    const now = new Date()
    const where = {
      status: { [Op.in]: RESUMABLE_UPLOAD_SESSION_STATUSES },
      expiresAt: { [Op.gt]: now }
    }

    const sessions = await this.uploadSessionModel.findAll({
      where: { ...where, ...this.getOwnerWhere(owner) },
      order: [['lastOpDate', 'DESC']]
    })
    const terminalLongJobUuids = await this.syncTerminalLongJobs(sessions)
    return sessions
      .filter(
        session =>
          this.isRecoveryEnabled(session.uploadType as UploadSessionType) &&
          !terminalLongJobUuids.has(session.longJobUuid)
      )
      .map(session => this.toDto(session))
  }

  async findResumableByHash(
    sessionId: string,
    uploadType: UploadSessionType,
    hash: string
  ): Promise<UploadSessionDto[]> {
    if (!this.isRecoveryEnabled(uploadType)) {
      return []
    }
    const owner = await this.resolveOwner(sessionId)
    const sessions = await this.uploadSessionModel.findAll({
      where: {
        uploadType,
        hash,
        status: { [Op.in]: RESUMABLE_UPLOAD_SESSION_STATUSES },
        expiresAt: { [Op.gt]: new Date() },
        ...this.getOwnerWhere(owner)
      },
      order: [['lastOpDate', 'DESC']]
    })
    const terminalLongJobUuids = await this.syncTerminalLongJobs(sessions)
    return sessions
      .filter(session => !terminalLongJobUuids.has(session.longJobUuid))
      .map(session => this.toDto(session))
  }

  async update(
    sessionId: string,
    longJobUuid: string,
    payload: UpdateUploadSessionPayload
  ): Promise<UploadSessionDto | null> {
    const owner = await this.resolveOwner(sessionId)
    const session = await this.uploadSessionModel.findOne({
      where: { longJobUuid, ...this.getOwnerWhere(owner) }
    })

    if (!session) {
      return null
    }

    await session.update(this.compactUpdatePayload(payload))
    if (payload.status && TERMINAL_UPLOAD_SESSION_STATUSES.includes(payload.status)) {
      this.clearAcknowledgedChunkRanges(owner, longJobUuid)
    }
    return this.withLongJobAndActionHints(this.toDto(session))
  }

  async acknowledgeChunk(
    sessionId: string,
    longJobUuid: string,
    payload: AcknowledgeUploadChunkPayload
  ): Promise<UploadSessionDto | null> {
    const owner = await this.resolveOwner(sessionId)
    const session = await this.uploadSessionModel.findOne({
      where: { longJobUuid, ...this.getOwnerWhere(owner) }
    })

    if (!session) {
      return null
    }

    const start = this.toSafeNonNegativeInteger(payload.start)
    const end = this.toSafeNonNegativeInteger(payload.end)
    if (start === undefined || end === undefined || end <= start) {
      return this.withLongJobAndActionHints(this.toDto(session))
    }

    const currentOffset = this.toSafeNonNegativeInteger((session as any).offset) ?? 0
    const nextOffset = this.resolveAcknowledgedChunkOffset(owner, longJobUuid, currentOffset, {
      start,
      end
    })

    await session.update(
      this.compactUpdatePayload({
        offset: nextOffset
      })
    )
    return this.withLongJobAndActionHints(this.toDto(session))
  }

  async updateFileAvailability(
    sessionId: string,
    longJobUuid: string,
    payload: UpdateUploadFileAvailabilityPayload
  ): Promise<UploadSessionDto | null> {
    const owner = await this.resolveOwner(sessionId)
    const session = await this.uploadSessionModel.findOne({
      where: { longJobUuid, ...this.getOwnerWhere(owner) }
    })

    if (!session) {
      return null
    }

    const now = new Date()
    const retryCount = this.toFiniteNumber((session as any).retryCount, 0)
    const maxRetryCount = this.toFiniteNumber(
      (session as any).maxRetryCount,
      DEFAULT_MAX_RETRY_COUNT
    )

    this.logUploadResume('file-availability', {
      longJobUuid,
      rootSessionId: (session as any).rootSessionId,
      status: session.status,
      fileAvailable: payload.fileAvailable,
      retryCount,
      maxRetryCount,
      nextRetryAt: (session as any).nextRetryAt,
      fileAvailableUntil: (session as any).fileAvailableUntil
    })

    if (!payload.fileAvailable) {
      this.logUploadResume('file-availability-transition', {
        longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        fromStatus: session.status,
        nextStatus: 'WAITING_FOR_FILE',
        reason: 'file-unavailable',
        retryCount,
        maxRetryCount
      })
      await session.update(
        this.compactUpdatePayload({
          status: 'WAITING_FOR_FILE',
          retryStatus: 'WAITING_FOR_FILE',
          fileAvailable: false,
          fileAvailableUntil: null,
          nextRetryAt: null,
          retryOwner: null,
          retryLockedUntil: null
        })
      )
      return this.toDto(session)
    }

    if (!FILE_AVAILABLE_RETRY_SCHEDULING_STATUSES.includes(session.status as UploadSessionStatus)) {
      this.logUploadResume('file-availability-transition', {
        longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        fromStatus: session.status,
        nextStatus: session.status,
        reason: 'heartbeat-only',
        retryCount,
        maxRetryCount
      })
      await session.update(
        this.compactUpdatePayload({
          fileAvailable: true,
          fileAvailableUntil: new Date(now.getTime() + FILE_AVAILABLE_HEARTBEAT_TTL),
          maxRetryCount
        })
      )
      return this.withLongJobAndActionHints(this.toDto(session))
    }

    if (retryCount >= maxRetryCount) {
      this.logUploadResume('file-availability-transition', {
        longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        fromStatus: session.status,
        nextStatus: 'RETRY_EXHAUSTED',
        reason: 'retry-exhausted',
        retryCount,
        maxRetryCount
      })
      await session.update(
        this.compactUpdatePayload({
          status: 'RETRY_EXHAUSTED',
          retryStatus: 'RETRY_EXHAUSTED',
          fileAvailable: true,
          fileAvailableUntil: new Date(now.getTime() + FILE_AVAILABLE_HEARTBEAT_TTL),
          nextRetryAt: null
        })
      )
      return this.toDto(session)
    }

    const nextRetryAt =
      session.status === 'RETRY_WAITING' && (session as any).nextRetryAt
        ? (session as any).nextRetryAt
        : new Date(now.getTime() + getUploadJobRetryDelayMs(retryCount))
    const fileAvailableUntil = this.getFileAvailabilityHeartbeatUntil(now, nextRetryAt)

    this.logUploadResume('file-availability-transition', {
      longJobUuid,
      rootSessionId: (session as any).rootSessionId,
      fromStatus: session.status,
      nextStatus: 'RETRY_WAITING',
      reason: 'file-available',
      retryCount,
      maxRetryCount,
      nextRetryAt
    })

    await session.update(
      this.compactUpdatePayload({
        status: 'RETRY_WAITING',
        retryStatus: 'RETRY_WAITING',
        fileAvailable: true,
        fileAvailableUntil,
        nextRetryAt,
        maxRetryCount
      })
    )
    return this.toDto(session)
  }

  async resolveOffset(sessionId: string, longJobUuid: string): Promise<UploadSessionDto | null> {
    const owner = await this.resolveOwner(sessionId)
    const session = await this.uploadSessionModel.findOne({
      where: { longJobUuid, ...this.getOwnerWhere(owner) }
    })

    if (!session) {
      this.logUploadResume('offset-resolve-miss', {
        longJobUuid,
        sessionId,
        ownerUserUuid: owner.userUuid,
        ownerAccountUuid: owner.accountUuid
      })
      return null
    }

    const dto = this.toDto(session)
    if (!this.isRecoveryEnabled(dto.uploadType)) {
      this.logUploadResume('offset-resolve-skip', {
        longJobUuid,
        uploadType: dto.uploadType,
        reason: 'upload-recovery-disabled'
      })
      return null
    }

    if (!this.uploadOffsetResolver) {
      this.logUploadResume('offset-resolve-skip', {
        longJobUuid,
        reason: 'resolver-unavailable'
      })
      return this.withLongJobAndActionHints(this.toDto(session))
    }

    this.logUploadResume('offset-resolve-start', {
      longJobUuid,
      uploadType: dto.uploadType,
      hash: dto.hash,
      status: dto.status,
      previousLongJobUuid: dto.previousLongJobUuid,
      replacedFromLongJobUuid: dto.replacedFromLongJobUuid
    })

    const resolved = await this.uploadOffsetResolver.resolve(dto)
    this.logUploadResume('offset-resolve-result', {
      longJobUuid,
      remoteLongJobUuid: resolved.longJobUuid,
      offset: resolved.offset,
      hasUploadUrl: Boolean(resolved.uploadUrl),
      hasArtifactUuid: Boolean(resolved.artifactUuid)
    })
    if (resolved.longJobUuid && resolved.longJobUuid !== longJobUuid) {
      this.logUploadResume('offset-resolve-mismatch', {
        requestedLongJobUuid: longJobUuid,
        remoteLongJobUuid: resolved.longJobUuid,
        uploadType: dto.uploadType,
        hash: dto.hash,
        status: dto.status,
        previousLongJobUuid: dto.previousLongJobUuid,
        replacedFromLongJobUuid: dto.replacedFromLongJobUuid
      })
      throw new BadRequestException('Upload session belongs to another long job')
    }

    await session.update(
      this.compactUpdatePayload({
        offset: resolved.offset,
        uploadUrl: resolved.uploadUrl,
        artifactUuid: resolved.artifactUuid
      })
    )
    return this.withLongJobAndActionHints(this.toDto(session))
  }

  async resolveUploadTarget(
    sessionId: string,
    longJobUuid: string,
    options: ResolveUploadTargetOptions = {}
  ): Promise<ResolvedUploadTarget | null> {
    const owner = await this.resolveOwner(sessionId)
    const session = await this.uploadSessionModel.findOne({
      where: { longJobUuid, ...this.getOwnerWhere(owner) }
    })

    if (!session) {
      const now = new Date()
      const replacementSession = await this.uploadSessionModel.findOne({
        where: {
          ...this.getOwnerWhere(owner),
          status: { [Op.in]: RESUMABLE_UPLOAD_SESSION_STATUSES },
          expiresAt: { [Op.gt]: now },
          [Op.or]: [{ previousLongJobUuid: longJobUuid }, { replacedFromLongJobUuid: longJobUuid }]
        }
      })
      if (replacementSession) {
        throw new ConflictException({
          statusCode: 409,
          code: 'UPLOAD_LONG_JOB_REPLACED',
          retryable: true,
          longJobUuid: replacementSession.longJobUuid,
          previousLongJobUuid: longJobUuid,
          message: 'Upload long job has been replaced; resume with the latest upload session.'
        })
      }
      return null
    }

    const dto = this.toDto(session)
    if (options.uploadTypes?.length && !options.uploadTypes.includes(dto.uploadType)) {
      throw new BadRequestException('Upload session type does not match upload proxy route')
    }

    if (!dto.resumable) {
      const policy = this.resolvePolicy(dto.uploadType)
      if (dto.status === 'FAILED' && policy.failedLongJobHandling === 'terminal') {
        throw new GoneException({
          statusCode: 410,
          code: 'UPLOAD_LONG_JOB_TERMINATED',
          retryable: false,
          longJobUuid: dto.longJobUuid,
          status: dto.status,
          retryStatus: dto.retryStatus ?? 'FAILED',
          message:
            policy.terminalUploadMessage?.(dto.longJobUuid, 'FAILED') ??
            `Upload long job ${dto.longJobUuid} is FAILED; this upload type cannot recreate a failed job.`
        })
      }
      throw new BadRequestException('Upload session is not resumable')
    }

    await this.ensureUploadTargetLongJobCanAcceptChunks(session)

    if (!dto.uploadUrl || dto.uploadUrl.trim() === '') {
      throw new BadRequestException('Upload session upload target is missing')
    }

    return {
      longJobUuid: dto.longJobUuid,
      uploadType: dto.uploadType,
      uploadUrl: dto.uploadUrl,
      artifactUuid: dto.artifactUuid,
      fileSize: dto.fileSize
    }
  }

  private async ensureUploadTargetLongJobCanAcceptChunks(
    session: ZsResumableUploadSession
  ): Promise<void> {
    const longJob = await this.zsLongJobModel.findOne?.({
      where: { longJobUuid: session.longJobUuid }
    })
    const terminalStatus = this.getBlockingLongJobStatus(longJob?.state)
    if (!terminalStatus) {
      return
    }

    const now = new Date()
    let retryPayload: UpdateUploadSessionPayload | undefined
    const policy = this.resolvePolicy(session.uploadType as UploadSessionType)
    if (terminalStatus === 'FAILED' && policy.failedLongJobHandling === 'terminal') {
      const updatePayload = this.buildTerminalFailurePayload(
        session,
        this.getTerminalLongJobReason(session.longJobUuid, terminalStatus)
      )
      this.logUploadResume('upload-target-terminal-longjob', {
        longJobUuid: session.longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        longJobState: longJob?.state,
        terminalStatus,
        fromStatus: session.status,
        nextStatus: updatePayload.status,
        retryStatus: updatePayload.retryStatus,
        reason: policy.failedLongJobLogReason ?? 'failed-longjob-not-retryable'
      })
      await session.update(this.compactUpdatePayload(updatePayload))
      throw new GoneException({
        statusCode: 410,
        code: 'UPLOAD_LONG_JOB_TERMINATED',
        retryable: false,
        longJobUuid: session.longJobUuid,
        status: updatePayload.status,
        retryStatus: updatePayload.retryStatus,
        message:
          policy.terminalUploadMessage?.(session.longJobUuid, terminalStatus) ??
          `Upload long job ${session.longJobUuid} is ${terminalStatus}; this upload type cannot recreate a failed job.`
      })
    }

    if (terminalStatus === 'FAILED' && this.canRetryFailedLongJob(session, now)) {
      retryPayload = this.buildRetryableLongJobPayload(
        session,
        longJob,
        now,
        this.getTerminalLongJobReason(session.longJobUuid, terminalStatus)
      )
      this.logUploadResume('upload-target-terminal-longjob', {
        longJobUuid: session.longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        longJobState: longJob?.state,
        terminalStatus,
        fromStatus: session.status,
        nextStatus: retryPayload.status,
        retryStatus: retryPayload.retryStatus,
        retryCount: retryPayload.retryCount,
        maxRetryCount: retryPayload.maxRetryCount
      })
      await session.update(this.compactUpdatePayload(retryPayload))
    }

    const retryable =
      terminalStatus === 'FAILED' &&
      (Boolean(retryPayload) || this.isFailedLongJobRetryOrchestrationStatus(session))
    const response = {
      statusCode: retryable ? 409 : 410,
      code: 'UPLOAD_LONG_JOB_TERMINATED',
      retryable,
      longJobUuid: session.longJobUuid,
      status: retryPayload?.status ?? terminalStatus,
      retryStatus: retryPayload?.retryStatus,
      nextRetryAt: retryPayload?.nextRetryAt,
      message: `Upload long job ${session.longJobUuid} is ${terminalStatus}; stop current chunk upload and refresh upload session.`
    }

    if (retryable) {
      throw new ConflictException(response)
    }
    throw new GoneException(response)
  }

  async expireStaleSessions(): Promise<void> {
    await this.uploadSessionModel.update(
      {
        status: 'EXPIRED',
        lastOpDate: new Date()
      },
      {
        where: {
          status: { [Op.in]: RESUMABLE_UPLOAD_SESSION_STATUSES },
          expiresAt: { [Op.lte]: new Date() }
        }
      }
    )
  }

  async markStaleUploadingSessions(): Promise<void> {
    await this.reconcileTerminalLongJobSessions()

    const now = new Date()
    const staleBefore = new Date(now.getTime() - STALE_UPLOADING_SESSION_DURATION)

    await this.uploadSessionModel.update(
      {
        status: 'WAITING_FOR_FILE',
        retryStatus: 'WAITING_FOR_FILE',
        fileAvailable: false,
        nextRetryAt: null,
        lastOpDate: now
      },
      {
        where: {
          status: 'UPLOADING',
          lastOpDate: { [Op.lte]: staleBefore },
          expiresAt: { [Op.gt]: now }
        }
      }
    )

    await this.uploadSessionModel.update(
      {
        status: 'WAITING_FOR_FILE',
        retryStatus: 'WAITING_FOR_FILE',
        fileAvailable: false,
        nextRetryAt: null,
        lastOpDate: now
      },
      {
        where: {
          status: { [Op.in]: ['WAITING_FOR_FILE_CHECK', 'RETRY_WAITING', 'RETRYING'] },
          fileAvailable: true,
          fileAvailableUntil: { [Op.lte]: now },
          expiresAt: { [Op.gt]: now }
        }
      }
    )
  }

  async reconcileTerminalLongJobSessions(): Promise<void> {
    const sessions = await this.uploadSessionModel.findAll({
      where: {
        status: { [Op.in]: RESUMABLE_UPLOAD_SESSION_STATUSES },
        expiresAt: { [Op.gt]: new Date() }
      }
    })
    await this.syncTerminalLongJobs(sessions)
  }

  async cancelUploadSessionsByArtifact(
    uploadType: UploadSessionType,
    artifactUuidValue: string,
    reason: string
  ): Promise<number> {
    const artifactUuid = artifactUuidValue?.trim()
    if (!artifactUuid) {
      return 0
    }

    const sessions = await this.uploadSessionModel.findAll({
      where: {
        uploadType,
        artifactUuid,
        status: { [Op.in]: RESUMABLE_UPLOAD_SESSION_STATUSES }
      }
    })

    await Promise.all(
      sessions.map(async session => {
        const updatePayload: UpdateUploadSessionPayload = {
          status: 'CANCELED',
          retryStatus: 'CANCELED',
          nextRetryAt: null,
          fileAvailable: false,
          fileAvailableUntil: null,
          retryOwner: null,
          retryLockedUntil: null,
          errorReason: reason,
          rootSessionId: (session as any).rootSessionId ?? session.longJobUuid,
          previousLongJobUuid: (session as any).previousLongJobUuid,
          replacedFromLongJobUuid: (session as any).replacedFromLongJobUuid
        }
        this.logUploadResume('upload-session-cancel', {
          uploadType,
          artifactUuid,
          longJobUuid: session.longJobUuid,
          rootSessionId: (session as any).rootSessionId,
          fromStatus: session.status,
          nextStatus: updatePayload.status,
          reason
        })
        await session.update(this.compactUpdatePayload(updatePayload))
      })
    )

    return sessions.length
  }

  async processRetryWaitingSessions(): Promise<void> {
    const now = new Date()
    const sessions = await this.uploadSessionModel.findAll({
      where: {
        status: 'RETRY_WAITING',
        nextRetryAt: { [Op.lte]: now },
        expiresAt: { [Op.gt]: now }
      },
      order: [['nextRetryAt', 'ASC']]
    })

    this.logUploadResume('retry-waiting-scan', {
      count: sessions.length,
      now
    })

    await Promise.all(sessions.map(session => this.processRetryWaitingSession(session, now)))
  }

  async cleanupTerminalSessions(): Promise<void> {
    const now = Date.now()
    const defaultRetentionBefore = new Date(now - DEFAULT_TERMINAL_SESSION_RETENTION)
    const failedRetentionBefore = new Date(now - FAILED_SESSION_RETENTION)

    await this.uploadSessionModel.destroy({
      where: {
        [Op.or]: [
          {
            status: { [Op.in]: ['COMPLETED', 'CANCELED', 'EXPIRED'] },
            lastOpDate: { [Op.lte]: defaultRetentionBefore }
          },
          {
            status: 'FAILED',
            lastOpDate: { [Op.lte]: failedRetentionBefore }
          }
        ]
      }
    })
  }

  private async resolveOwner(sessionId?: string): Promise<UploadSessionOwner> {
    const normalizedSessionId = sessionId ?? ''
    const session = normalizedSessionId
      ? await this.zsSessionModel.findOne({
          where: { sessionId: normalizedSessionId }
        })
      : null

    return {
      sessionId: normalizedSessionId,
      userUuid: session?.userId,
      accountUuid: session?.accountId
    }
  }

  private getOwnerWhere(owner: UploadSessionOwner) {
    if (!owner.userUuid) {
      return { sessionId: owner.sessionId }
    }
    return {
      userUuid: owner.userUuid,
      ...(owner.accountUuid ? { accountUuid: owner.accountUuid } : {})
    }
  }

  private async processRetryWaitingSession(
    session: ZsResumableUploadSession,
    now: Date
  ): Promise<void> {
    const retryCount = this.toFiniteNumber((session as any).retryCount, 0)
    const maxRetryCount = this.toFiniteNumber(
      (session as any).maxRetryCount,
      DEFAULT_MAX_RETRY_COUNT
    )
    const fileAvailableUntil = this.resolveDate((session as any).fileAvailableUntil)

    this.logUploadResume('retry-session-check', {
      longJobUuid: session.longJobUuid,
      rootSessionId: (session as any).rootSessionId,
      status: session.status,
      retryCount,
      maxRetryCount,
      fileAvailable: (session as any).fileAvailable,
      fileAvailableUntil,
      nextRetryAt: (session as any).nextRetryAt
    })

    const policy = this.resolvePolicy(session.uploadType as UploadSessionType)
    if (policy.failedLongJobHandling === 'terminal') {
      const updatePayload = this.buildTerminalFailurePayload(
        session,
        this.getTerminalLongJobReason(session.longJobUuid, 'FAILED')
      )
      this.logUploadResume('retry-session-transition', {
        longJobUuid: session.longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        fromStatus: session.status,
        nextStatus: updatePayload.status,
        retryStatus: updatePayload.retryStatus,
        reason: policy.failedLongJobLogReason ?? 'failed-longjob-not-retryable',
        retryCount,
        maxRetryCount
      })
      await session.update(this.compactUpdatePayload(updatePayload))
      return
    }

    if (!(session as any).fileAvailable || !fileAvailableUntil || fileAvailableUntil <= now) {
      this.logUploadResume('retry-session-transition', {
        longJobUuid: session.longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        fromStatus: session.status,
        nextStatus: 'WAITING_FOR_FILE',
        reason: 'file-heartbeat-expired',
        retryCount,
        maxRetryCount
      })
      await session.update(
        this.compactUpdatePayload({
          status: 'WAITING_FOR_FILE',
          retryStatus: 'WAITING_FOR_FILE',
          fileAvailable: false,
          fileAvailableUntil: null,
          nextRetryAt: null,
          retryOwner: null,
          retryLockedUntil: null
        })
      )
      return
    }

    if (retryCount >= maxRetryCount) {
      this.logUploadResume('retry-session-transition', {
        longJobUuid: session.longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        fromStatus: session.status,
        nextStatus: 'RETRY_EXHAUSTED',
        reason: 'retry-exhausted',
        retryCount,
        maxRetryCount
      })
      await session.update(
        this.compactUpdatePayload({
          status: 'RETRY_EXHAUSTED',
          retryStatus: 'RETRY_EXHAUSTED',
          nextRetryAt: null,
          retryOwner: null,
          retryLockedUntil: null
        })
      )
      return
    }

    const retryOwner = this.getRetryOwner()
    const retryLockedUntil = new Date(now.getTime() + RETRY_LOCK_DURATION)
    const claimPayload = this.compactUpdatePayload({
      status: 'RETRYING',
      retryStatus: 'RETRYING',
      retryOwner,
      retryLockedUntil
    })

    this.logUploadResume('retry-session-transition', {
      longJobUuid: session.longJobUuid,
      rootSessionId: (session as any).rootSessionId,
      fromStatus: session.status,
      nextStatus: 'RETRYING',
      reason: 'retry-due',
      retryCount,
      maxRetryCount
    })

    const claimed = await this.claimRetryWaitingSession(session, now, claimPayload)
    if (!claimed) {
      this.logUploadResume('retry-session-skip', {
        longJobUuid: session.longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        status: session.status,
        reason: 'retry-lock-not-acquired',
        retryCount,
        maxRetryCount
      })
      return
    }

    if (!this.uploadJobRetryService) {
      await this.handleRetryJobCreationFailed(
        session,
        retryCount,
        maxRetryCount,
        now,
        'Upload job retry service is unavailable'
      )
      return
    }

    const oldLongJobUuid = session.longJobUuid
    let result: UploadJobRetryResult
    try {
      this.logUploadResume('retry-job-recreate-start', {
        oldLongJobUuid,
        rootSessionId: (session as any).rootSessionId,
        uploadType: (session as any).uploadType,
        jobName: (session as any).jobName,
        retryCount,
        maxRetryCount,
        hasJobData: Boolean((session as any).jobData)
      })
      // A submitted replacement has no upload target until target discovery succeeds.
      // Keep this checkpoint across rescheduling so a query failure cannot submit again.
      const hasPendingTarget = Boolean(
        session.replacedFromLongJobUuid &&
        session.previousLongJobUuid !== session.longJobUuid &&
        !session.artifactUuid && !session.uploadUrl
      )
      result = hasPendingTarget
        ? await this.uploadJobRetryService.resumeUploadJobTarget(this.toDto(session))
        : await this.uploadJobRetryService.recreateUploadJob(this.toDto(session), async longJobUuid => {
            await session.update(
              this.compactUpdatePayload({
                longJobUuid,
                artifactUuid: null,
                uploadUrl: null,
                offset: 0,
                previousLongJobUuid: oldLongJobUuid,
                replacedFromLongJobUuid: session.replacedFromLongJobUuid ?? oldLongJobUuid,
                rootSessionId: session.rootSessionId ?? oldLongJobUuid
              })
            )
          })
    } catch (error) {
      if (error instanceof UploadJobAssociationError) {
        await session.update({
          status: 'RETRY_EXHAUSTED',
          retryStatus: 'RETRY_EXHAUSTED',
          nextRetryAt: null,
          retryOwner: null,
          retryLockedUntil: null,
          errorReason: error.message
        })
        return
      }
      await this.handleRetryJobCreationFailed(session, retryCount, maxRetryCount, now, error)
      return
    }

    this.logUploadResume('retry-job-recreate-success', {
      oldLongJobUuid,
      newLongJobUuid: result.longJobUuid,
      rootSessionId: (session as any).rootSessionId,
      nextStatus: 'RETRY_READY',
      retryCount: retryCount + 1,
      maxRetryCount,
      hasArtifactUuid: Boolean(result.artifactUuid),
      hasUploadUrl: Boolean(result.uploadUrl)
    })

    await session.update(
      this.compactUpdatePayload({
        status: 'RETRY_READY',
        retryStatus: 'RETRY_READY',
        retryCount: retryCount + 1,
        lastRetryAt: now,
        nextRetryAt: null,
        longJobUuid: result.longJobUuid,
        artifactUuid: result.artifactUuid ?? null,
        uploadUrl: result.uploadUrl ?? null,
        offset: 0,
        previousLongJobUuid: session.previousLongJobUuid ?? oldLongJobUuid,
        replacedFromLongJobUuid: session.replacedFromLongJobUuid ?? oldLongJobUuid,
        rootSessionId: session.rootSessionId ?? oldLongJobUuid,
        errorReason: null,
        retryOwner: null,
        retryLockedUntil: null
      })
    )
  }

  private async handleRetryJobCreationFailed(
    session: ZsResumableUploadSession,
    retryCount: number,
    maxRetryCount: number,
    now: Date,
    error: unknown
  ): Promise<void> {
    const nextRetryCount = retryCount + 1
    const errorReason = this.stringifyRetryError(error)

    if (nextRetryCount >= maxRetryCount) {
      this.logUploadResume('retry-job-recreate-failed', {
        longJobUuid: session.longJobUuid,
        rootSessionId: (session as any).rootSessionId,
        nextStatus: 'RETRY_EXHAUSTED',
        retryCount: nextRetryCount,
        maxRetryCount,
        errorReason: this.truncateLogValue(errorReason)
      })
      await session.update(
        this.compactUpdatePayload({
          status: 'RETRY_EXHAUSTED',
          retryStatus: 'RETRY_EXHAUSTED',
          retryCount: nextRetryCount,
          lastRetryAt: now,
          nextRetryAt: null,
          retryOwner: null,
          retryLockedUntil: null,
          errorReason
        })
      )
      return
    }

    const nextRetryAt = new Date(now.getTime() + getUploadJobRetryDelayMs(nextRetryCount))
    const fileAvailableUntil = this.getRetryFailureFileAvailableUntil(session, now, nextRetryAt)
    this.logUploadResume('retry-job-recreate-failed', {
      longJobUuid: session.longJobUuid,
      rootSessionId: (session as any).rootSessionId,
      nextStatus: 'RETRY_WAITING',
      retryCount: nextRetryCount,
      maxRetryCount,
      nextRetryAt,
      fileAvailableUntil,
      errorReason: this.truncateLogValue(errorReason)
    })

    await session.update(
      this.compactUpdatePayload({
        status: 'RETRY_WAITING',
        retryStatus: 'RETRY_WAITING',
        retryCount: nextRetryCount,
        lastRetryAt: now,
        nextRetryAt,
        fileAvailable: fileAvailableUntil ? true : undefined,
        fileAvailableUntil,
        retryOwner: null,
        retryLockedUntil: null,
        errorReason
      })
    )
  }

  private async claimRetryWaitingSession(
    session: ZsResumableUploadSession,
    now: Date,
    claimPayload: UploadSessionUpdateData
  ): Promise<boolean> {
    if (typeof this.uploadSessionModel?.update !== 'function') {
      await session.update(claimPayload)
      return true
    }

    const where = {
      ...((session as any).id ? { id: (session as any).id } : { longJobUuid: session.longJobUuid }),
      status: 'RETRY_WAITING',
      nextRetryAt: { [Op.lte]: now },
      expiresAt: { [Op.gt]: now },
      [Op.or]: [{ retryLockedUntil: null }, { retryLockedUntil: { [Op.lte]: now } }]
    }
    const [affectedCount] = await this.uploadSessionModel.update(claimPayload, { where })

    if (!affectedCount) {
      return false
    }

    Object.assign(session, claimPayload)
    return true
  }

  private getRetryFailureFileAvailableUntil(
    session: ZsResumableUploadSession,
    now: Date,
    nextRetryAt: Date
  ): Date | undefined {
    const currentFileAvailableUntil = this.resolveDate((session as any).fileAvailableUntil)
    if (
      !(session as any).fileAvailable ||
      !currentFileAvailableUntil ||
      currentFileAvailableUntil <= now
    ) {
      return undefined
    }

    return new Date(
      Math.max(
        currentFileAvailableUntil.getTime(),
        nextRetryAt.getTime() + FILE_AVAILABLE_HEARTBEAT_TTL
      )
    )
  }

  private getFileAvailabilityHeartbeatUntil(now: Date, nextRetryAt?: Date | string | null): Date {
    const heartbeatUntil = new Date(now.getTime() + FILE_AVAILABLE_HEARTBEAT_TTL)
    const resolvedNextRetryAt = this.resolveDate(nextRetryAt)
    if (!resolvedNextRetryAt) {
      return heartbeatUntil
    }

    return new Date(
      Math.max(
        heartbeatUntil.getTime(),
        resolvedNextRetryAt.getTime() + FILE_AVAILABLE_HEARTBEAT_TTL
      )
    )
  }

  private stringifyRetryError(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message
    }
    if (typeof error === 'string' && error) {
      return error
    }
    return 'Failed to recreate upload job'
  }

  private getRetryOwner(): string {
    return process.env.HOSTNAME ?? process.env.INSTANCE_ID ?? 'zsv-bff'
  }

  private async syncTerminalLongJobs(sessions: ZsResumableUploadSession[]): Promise<Set<string>> {
    const longJobUuids = Array.from(
      new Set(
        sessions
          .map(session => session.longJobUuid)
          .filter((longJobUuid): longJobUuid is string => Boolean(longJobUuid))
      )
    )

    if (!longJobUuids.length) {
      return new Set()
    }

    const longJobs = await this.zsLongJobModel.findAll({
      where: {
        longJobUuid: { [Op.in]: longJobUuids }
      }
    })
    const longJobMap = new Map(longJobs.map(longJob => [longJob.longJobUuid, longJob]))
    const terminalLongJobUuids = new Set<string>()
    const now = new Date()

    await Promise.all(
      sessions.map(async session => {
        const longJob = longJobMap.get(session.longJobUuid)
        const longJobState = longJob?.state
        const terminalStatus = this.getTerminalStatus(longJobState)
        this.logUploadResume('session-longjob-sync', {
          longJobUuid: session.longJobUuid,
          rootSessionId: (session as any).rootSessionId,
          sessionStatus: session.status,
          longJobState,
          terminalStatus,
          retryCount: (session as any).retryCount,
          retryStatus: (session as any).retryStatus
        })
        if (terminalStatus) {
          if (terminalStatus === 'FAILED') {
            const policy = this.resolvePolicy(session.uploadType as UploadSessionType)
            if (policy.failedLongJobHandling === 'terminal') {
              const updatePayload = this.buildTerminalFailurePayload(
                session,
                this.getTerminalLongJobReason(session.longJobUuid, terminalStatus)
              )
              terminalLongJobUuids.add(session.longJobUuid)
              this.logUploadResume('session-state-sync', {
                longJobUuid: session.longJobUuid,
                rootSessionId: (session as any).rootSessionId,
                longJobState,
                fromStatus: session.status,
                nextStatus: updatePayload.status,
                retryStatus: updatePayload.retryStatus,
                reason: policy.failedLongJobLogReason ?? 'failed-longjob-not-retryable'
              })
              await session.update(this.compactUpdatePayload(updatePayload))
              return
            }

            if (this.canRetryFailedLongJob(session, now)) {
              const updatePayload = this.buildRetryableLongJobPayload(
                session,
                longJob,
                now,
                this.getTerminalLongJobReason(session.longJobUuid, terminalStatus)
              )
              this.logUploadResume('session-state-sync', {
                longJobUuid: session.longJobUuid,
                rootSessionId: (session as any).rootSessionId,
                longJobState,
                fromStatus: session.status,
                nextStatus: updatePayload.status,
                retryStatus: updatePayload.retryStatus,
                reason: 'failed-longjob',
                retryCount: updatePayload.retryCount,
                maxRetryCount: updatePayload.maxRetryCount,
                nextRetryAt: updatePayload.nextRetryAt,
                fileAvailable: updatePayload.fileAvailable,
                hasJobData: Boolean(updatePayload.jobData)
              })
              await session.update(
                this.compactUpdatePayload({
                  ...updatePayload
                })
              )
              return
            }
            if (this.isFailedLongJobRetryOrchestrationStatus(session)) {
              this.logUploadResume('session-state-sync-skip', {
                longJobUuid: session.longJobUuid,
                rootSessionId: (session as any).rootSessionId,
                longJobState,
                status: session.status,
                retryStatus: (session as any).retryStatus,
                reason: 'failed-longjob-orchestrating'
              })
              return
            }
          }

          terminalLongJobUuids.add(session.longJobUuid)
          this.logUploadResume('session-state-sync', {
            longJobUuid: session.longJobUuid,
            rootSessionId: (session as any).rootSessionId,
            longJobState,
            fromStatus: session.status,
            nextStatus: terminalStatus,
            reason: 'terminal-longjob'
          })
          await session.update({
            status: terminalStatus,
            errorReason: this.getTerminalLongJobReason(session.longJobUuid, terminalStatus),
            lastOpDate: now
          })
          return
        }

        if (
          this.isSuspendedLongJob(longJobState) &&
          session.status === 'UPLOADING' &&
          !this.hasFreshFileAvailability(session, now)
        ) {
          this.logUploadResume('session-state-sync', {
            longJobUuid: session.longJobUuid,
            rootSessionId: (session as any).rootSessionId,
            longJobState,
            fromStatus: session.status,
            nextStatus: 'WAITING_FOR_FILE',
            retryStatus: 'WAITING_FOR_FILE',
            reason: 'suspended-longjob'
          })
          await session.update({
            status: 'WAITING_FOR_FILE',
            retryStatus: 'WAITING_FOR_FILE',
            lastOpDate: now
          })
        }
      })
    )

    return terminalLongJobUuids
  }

  private isSuspendedLongJob(longJobState?: string): boolean {
    if (!longJobState) {
      return false
    }
    return SUSPENDED_LONG_JOB_STATUSES.includes(longJobState.toUpperCase())
  }

  private isCancelingLongJob(longJobState?: string): boolean {
    if (!longJobState) {
      return false
    }
    return CANCELING_LONG_JOB_STATUSES.includes(longJobState.toUpperCase())
  }

  private isSuspendedAction(actionStatus?: string): boolean {
    return actionStatus?.toUpperCase() === ACTION_SUSPENDED_STATUS.toUpperCase()
  }

  private getLongJobActionId(longJob: Pick<ZsLongJob, 'actionId' | 'clientJobUuid'> | null) {
    return longJob?.actionId || longJob?.clientJobUuid
  }

  private async withLongJobAndActionHints(dto: UploadSessionDto): Promise<UploadSessionDto> {
    if (!dto.longJobUuid) {
      return dto
    }

    const longJobModel = this.zsLongJobModel as unknown as {
      findOne?: (options: unknown) => Promise<ZsLongJob | null>
    }
    const longJob = await longJobModel.findOne?.({
      where: { longJobUuid: dto.longJobUuid }
    })
    const longJobState = (longJob as any)?.state
    const actionId = this.getLongJobActionId(longJob)
    if (!longJobState) {
      return {
        ...dto,
        ...(actionId ? { actionId } : {})
      }
    }
    if (dto.status !== 'UPLOADING') {
      return {
        ...dto,
        ...(actionId ? { actionId } : {}),
        longJobState
      }
    }
    if (!actionId) {
      return {
        ...dto,
        longJobState,
        shouldResumeLongJob: this.isSuspendedLongJob(longJobState)
      }
    }
    const actionStatus = await this.getActionStatus(actionId)
    const shouldRefreshOperationLog = this.isSuspendedAction(actionStatus)

    return {
      ...dto,
      actionId,
      longJobState,
      shouldResumeLongJob: this.isSuspendedLongJob(longJobState),
      ...(shouldRefreshOperationLog ? { shouldRefreshOperationLog } : {})
    }
  }

  private async getActionStatus(actionId: string): Promise<string | undefined> {
    const actionModel = this.zsActionModel as unknown as {
      findOne?: (options: unknown) => Promise<Pick<ZsAction, 'status'> | null>
    }
    const action = await actionModel.findOne?.({
      where: { actionId }
    })
    return action?.status
  }

  private canWaitForFileCheck(session: ZsResumableUploadSession): boolean {
    const status = (session as any).status as UploadSessionStatus
    if (!FAILED_LONG_JOB_FILE_CHECK_STATUSES.includes(status)) {
      return false
    }
    const retryCount = this.toFiniteNumber((session as any).retryCount, 0)
    const maxRetryCount = this.toFiniteNumber(
      (session as any).maxRetryCount,
      DEFAULT_MAX_RETRY_COUNT
    )
    return retryCount < maxRetryCount
  }

  private canRetryFailedLongJob(session: ZsResumableUploadSession, now: Date): boolean {
    if (this.canWaitForFileCheck(session)) {
      return true
    }
    if (
      (session as any).status !== 'WAITING_FOR_FILE' ||
      !this.hasFreshFileAvailability(session, now)
    ) {
      return false
    }
    const retryCount = this.toFiniteNumber((session as any).retryCount, 0)
    const maxRetryCount = this.toFiniteNumber(
      (session as any).maxRetryCount,
      DEFAULT_MAX_RETRY_COUNT
    )
    return retryCount < maxRetryCount
  }

  private resolvePolicy(uploadType: UploadSessionType): UploadSessionPolicy {
    return (
      this.uploadSessionPolicyRegistry?.resolve(uploadType) ?? {
        uploadType,
        recovery: 'enabled',
        failedLongJobHandling: 'retry'
      }
    )
  }

  private isRecoveryEnabled(uploadType: UploadSessionType): boolean {
    return this.resolvePolicy(uploadType).recovery === 'enabled'
  }

  private buildTerminalFailurePayload(
    session: ZsResumableUploadSession,
    errorReason: string
  ): UpdateUploadSessionPayload {
    return {
      status: 'FAILED',
      retryStatus: 'FAILED',
      nextRetryAt: null,
      fileAvailable: false,
      fileAvailableUntil: null,
      retryOwner: null,
      retryLockedUntil: null,
      errorReason,
      jobName: (session as any).jobName,
      jobData: (session as any).jobData,
      actionName: (session as any).actionName,
      resourceType: (session as any).resourceType,
      rootSessionId: (session as any).rootSessionId ?? session.longJobUuid,
      previousLongJobUuid: (session as any).previousLongJobUuid,
      replacedFromLongJobUuid: (session as any).replacedFromLongJobUuid
    }
  }

  private isFailedLongJobRetryOrchestrationStatus(session: ZsResumableUploadSession): boolean {
    return FAILED_LONG_JOB_RETRY_ORCHESTRATION_STATUSES.includes(
      (session as any).status as UploadSessionStatus
    )
  }

  private buildFailedLongJobRetryPayload(
    session: ZsResumableUploadSession,
    longJob?: ZsLongJob
  ): UpdateUploadSessionPayload {
    const longJobData = this.normalizeJobData((longJob as any)?.data)
    return {
      status: 'WAITING_FOR_FILE_CHECK',
      retryStatus: 'WAITING_FOR_FILE_CHECK',
      retryCount: this.toFiniteNumber((session as any).retryCount, 0),
      maxRetryCount: this.toFiniteNumber((session as any).maxRetryCount, DEFAULT_MAX_RETRY_COUNT),
      nextRetryAt: null,
      fileAvailable: false,
      fileAvailableUntil: null,
      retryOwner: null,
      retryLockedUntil: null,
      jobName: (session as any).jobName ?? (longJob as any)?.jobName,
      jobData: (session as any).jobData ?? longJobData,
      resourceType: (session as any).resourceType ?? (longJob as any)?.resourceType,
      replacedFromLongJobUuid: (session as any).replacedFromLongJobUuid,
      previousLongJobUuid: (session as any).previousLongJobUuid ?? session.longJobUuid,
      rootSessionId: (session as any).rootSessionId ?? session.longJobUuid
    }
  }

  private buildRetryableLongJobPayload(
    session: ZsResumableUploadSession,
    longJob: ZsLongJob | undefined,
    now: Date,
    errorReason?: string
  ): UpdateUploadSessionPayload {
    const retryPayload = this.buildFailedLongJobRetryPayload(session, longJob)
    if (!this.hasFreshFileAvailability(session, now)) {
      return {
        ...retryPayload,
        errorReason
      }
    }

    const retryCount = this.toFiniteNumber((session as any).retryCount, 0)
    const nextRetryAt =
      this.resolveDate((session as any).nextRetryAt) ??
      new Date(now.getTime() + getUploadJobRetryDelayMs(retryCount))
    return {
      ...retryPayload,
      status: 'RETRY_WAITING',
      retryStatus: 'RETRY_WAITING',
      fileAvailable: true,
      fileAvailableUntil: this.getRetryFailureFileAvailableUntil(session, now, nextRetryAt),
      nextRetryAt,
      errorReason
    }
  }

  private hasFreshFileAvailability(session: ZsResumableUploadSession, now: Date): boolean {
    const fileAvailableUntil = this.resolveDate((session as any).fileAvailableUntil)
    return Boolean((session as any).fileAvailable && fileAvailableUntil && fileAvailableUntil > now)
  }

  private getTerminalStatus(longJobState?: string): UploadSessionStatus | undefined {
    if (!longJobState) {
      return undefined
    }
    return TERMINAL_LONG_JOB_STATUS_MAP[longJobState.toUpperCase()]
  }

  private getBlockingLongJobStatus(longJobState?: string): UploadSessionStatus | undefined {
    if (this.isCancelingLongJob(longJobState)) {
      return 'CANCELED'
    }
    return this.getTerminalStatus(longJobState)
  }

  private getTerminalLongJobReason(
    longJobUuid: string,
    status: UploadSessionStatus
  ): string | undefined {
    if (status === 'COMPLETED') {
      return undefined
    }
    return `Long job ${longJobUuid} is ${status}; upload session cannot resume.`
  }

  private compactUpdatePayload(payload: UpdateUploadSessionPayload): UploadSessionUpdateData {
    const data: UploadSessionUpdateData = {
      lastOpDate: new Date()
    }

    if (typeof payload.offset === 'number' && Number.isFinite(payload.offset)) {
      data.offset = payload.offset
    }
    if (payload.status) {
      data.status = payload.status
    }
    if (payload.longJobUuid !== undefined) {
      data.longJobUuid = payload.longJobUuid
    }
    if (payload.pauseReason !== undefined) {
      data.pauseReason = payload.pauseReason
    } else if (payload.status === 'PAUSED') {
      data.pauseReason = 'USER'
    } else if (payload.status) {
      data.pauseReason = null
    }
    if (payload.uploadUrl !== undefined) {
      data.uploadUrl = payload.uploadUrl
    }
    if (payload.artifactUuid !== undefined) {
      data.artifactUuid = payload.artifactUuid
    }
    if (payload.errorReason !== undefined) {
      data.errorReason = payload.errorReason
    }
    if (payload.jobName !== undefined) {
      data.jobName = payload.jobName
    }
    if (payload.jobData !== undefined) {
      data.jobData = payload.jobData
    }
    if (payload.actionName !== undefined) {
      data.actionName = payload.actionName
    }
    if (payload.resourceType !== undefined) {
      data.resourceType = payload.resourceType
    }
    if (typeof payload.retryCount === 'number' && Number.isFinite(payload.retryCount)) {
      data.retryCount = payload.retryCount
    }
    if (typeof payload.maxRetryCount === 'number' && Number.isFinite(payload.maxRetryCount)) {
      data.maxRetryCount = payload.maxRetryCount
    }
    if (payload.retryStatus !== undefined) {
      data.retryStatus = payload.retryStatus
    } else if (payload.status === 'UPLOADING') {
      data.retryStatus = 'UPLOADING'
    }
    if (payload.fileAvailable !== undefined) {
      data.fileAvailable = payload.fileAvailable
    }
    if (payload.rootSessionId !== undefined) {
      data.rootSessionId = payload.rootSessionId
    }
    if (payload.replacedFromLongJobUuid !== undefined) {
      data.replacedFromLongJobUuid = payload.replacedFromLongJobUuid
    }
    if (payload.previousLongJobUuid !== undefined) {
      data.previousLongJobUuid = payload.previousLongJobUuid
    }
    if (payload.retryOwner !== undefined) {
      data.retryOwner = payload.retryOwner
    }
    this.assignNullableDate(data, 'nextRetryAt', payload.nextRetryAt)
    this.assignNullableDate(data, 'lastRetryAt', payload.lastRetryAt)
    this.assignNullableDate(data, 'fileAvailableUntil', payload.fileAvailableUntil)
    this.assignNullableDate(data, 'retryLockedUntil', payload.retryLockedUntil)
    const expiresAt = this.resolveDate(payload.expiresAt)
    if (expiresAt) {
      data.expiresAt = expiresAt
    }
    return data
  }

  private resolveDate(value?: string | Date): Date | undefined {
    if (!value) {
      return undefined
    }
    const date = value instanceof Date ? value : new Date(value)
    return Number.isNaN(date.getTime()) ? undefined : date
  }

  private resolveNullableDate(value?: string | Date | null): Date | null | undefined {
    if (value === null) {
      return null
    }
    return this.resolveDate(value)
  }

  private assignNullableDate<
    T extends keyof Pick<
      UploadSessionUpdateData,
      'nextRetryAt' | 'lastRetryAt' | 'fileAvailableUntil' | 'retryLockedUntil'
    >
  >(data: UploadSessionUpdateData, key: T, value?: string | Date | null): void {
    const date = this.resolveNullableDate(value)
    if (date !== undefined) {
      data[key] = date as UploadSessionUpdateData[T]
    }
  }

  private normalizeJobData(value: unknown): string | undefined {
    if (!value) {
      return undefined
    }
    return typeof value === 'string' ? value : JSON.stringify(value)
  }

  private toFiniteNumber(value: unknown, fallback: number): number {
    const numberValue = Number(value)
    return Number.isFinite(numberValue) ? numberValue : fallback
  }

  private toSafeNonNegativeInteger(value: unknown): number | undefined {
    const numberValue = Number(value)
    return Number.isSafeInteger(numberValue) && numberValue >= 0 ? numberValue : undefined
  }

  private resolveAcknowledgedChunkOffset(
    owner: UploadSessionOwner,
    longJobUuid: string,
    currentOffset: number,
    acknowledgedRange: { start: number; end: number }
  ): number {
    const key = this.getAcknowledgedChunkKey(owner, longJobUuid)
    const ranges = [...(this.acknowledgedChunkRanges.get(key) ?? []), acknowledgedRange]
      .filter(range => range.end > currentOffset)
      .sort((left, right) => left.start - right.start || left.end - right.end)

    let nextOffset = currentOffset
    const pendingRanges: Array<{ start: number; end: number }> = []
    for (const range of ranges) {
      if (range.end <= nextOffset) {
        continue
      }
      if (range.start <= nextOffset) {
        nextOffset = Math.max(nextOffset, range.end)
        continue
      }
      pendingRanges.push(range)
    }

    const unresolvedRanges = pendingRanges.filter(range => range.end > nextOffset)
    if (unresolvedRanges.length) {
      this.acknowledgedChunkRanges.set(key, unresolvedRanges)
    } else {
      this.acknowledgedChunkRanges.delete(key)
    }
    return nextOffset
  }

  private getAcknowledgedChunkKey(owner: UploadSessionOwner, longJobUuid: string): string {
    return [owner.sessionId, owner.userUuid ?? '', owner.accountUuid ?? '', longJobUuid].join(':')
  }

  private clearAcknowledgedChunkRanges(owner: UploadSessionOwner, longJobUuid: string): void {
    this.acknowledgedChunkRanges.delete(this.getAcknowledgedChunkKey(owner, longJobUuid))
  }

  private truncateLogValue(value?: string): string | undefined {
    return value ? value.slice(0, 500) : undefined
  }

  private logUploadResume(stage: string, payload: Record<string, unknown>): void {
    this.logger?.debugJson({
      type: 'uploadResume',
      stage,
      ...payload
    })
  }

  private toDto(row: ZsResumableUploadSession): UploadSessionDto {
    const raw = row.get({ plain: true }) as ZsResumableUploadSession & {
      status: UploadSessionStatus
      expiresAt?: Date
    }
    const expired = raw.expiresAt ? new Date(raw.expiresAt).getTime() <= Date.now() : false

    return {
      sessionId: raw.sessionId,
      userUuid: raw.userUuid,
      accountUuid: raw.accountUuid,
      uploadType: raw.uploadType as UploadSessionType,
      hash: raw.hash,
      fileName: raw.fileName,
      fileSize: raw.fileSize,
      lastModified: raw.lastModified,
      longJobUuid: raw.longJobUuid,
      artifactUuid: raw.artifactUuid,
      uploadUrl: raw.uploadUrl,
      offset: raw.offset ?? 0,
      status:
        expired && !TERMINAL_UPLOAD_SESSION_STATUSES.includes(raw.status) ? 'EXPIRED' : raw.status,
      pauseReason: raw.pauseReason,
      errorReason: raw.errorReason,
      expiresAt: raw.expiresAt,
      createDate: raw.createDate,
      lastOpDate: raw.lastOpDate,
      jobName: raw.jobName,
      jobData: raw.jobData,
      actionName: raw.actionName,
      resourceType: raw.resourceType,
      retryCount: raw.retryCount ?? 0,
      maxRetryCount: raw.maxRetryCount ?? DEFAULT_MAX_RETRY_COUNT,
      nextRetryAt: raw.nextRetryAt,
      lastRetryAt: raw.lastRetryAt,
      retryStatus: raw.retryStatus,
      fileAvailable: raw.fileAvailable,
      fileAvailableUntil: raw.fileAvailableUntil,
      rootSessionId: raw.rootSessionId,
      replacedFromLongJobUuid: raw.replacedFromLongJobUuid,
      previousLongJobUuid: raw.previousLongJobUuid,
      retryOwner: raw.retryOwner,
      retryLockedUntil: raw.retryLockedUntil,
      resumable: RESUMABLE_UPLOAD_SESSION_STATUSES.includes(raw.status) && !expired
    }
  }
}
