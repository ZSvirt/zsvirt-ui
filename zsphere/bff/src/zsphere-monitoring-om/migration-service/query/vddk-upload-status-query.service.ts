import { Inject, Injectable, Logger } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Op as SqlOp } from 'sequelize'

import { Op } from '@/api/zstack/base/query-base'
import { GetZMigrateGatewayVmInstancesAction } from '@/api/zstack/GetZMigrateGatewayVmInstancesAction'
import { QueryLongJobAction } from '@/api/zstack/QueryLongJobAction'
import type { LongJobInventory } from '@/api/zstack/types'
import { LongJobState } from '@/common/enum'
import { ZsLongJob } from '@/model/zs-long-job.model'

import { VddkUploadStatus } from '../migration-service.model'

const VDDK_UPLOAD_JOB_NAME = 'APIUploadSoftwarePackageToVmMsg'
const LOCAL_PAGE_SIZE = 100
const REMOTE_PAGE_SIZE = 50

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Reads existing job associations only; the common LongJob owner retains all writes. */
@Injectable()
export class VddkUploadStatusQueryService {
  @InjectModel(ZsLongJob) private readonly zsLongJob: typeof ZsLongJob
  @Inject() private readonly gatewayVmAction: GetZMigrateGatewayVmInstancesAction
  @Inject() private readonly queryLongJobAction: QueryLongJobAction
  private readonly logger = new Logger(VddkUploadStatusQueryService.name)

  async getUploadStatus(vddkUploaded: boolean | undefined): Promise<VddkUploadStatus> {
    let managementVmUuid: string | undefined
    let stage = 'management-vm'
    try {
      const gatewayResult = await this.gatewayVmAction.call({}, {}, false)
      if (!gatewayResult || typeof gatewayResult !== 'object') {
        throw new Error('Invalid management VM response')
      }
      const vmUuid = gatewayResult.managementVmInstanceUuid
      if (vmUuid === undefined || vmUuid === null || vmUuid === '') {
        return VddkUploadStatus.NOT_UPLOADED
      }
      if (typeof vmUuid !== 'string') {
        throw new Error('Invalid management VM UUID')
      }
      managementVmUuid = vmUuid

      const seenUuids = new Set<string>()
      const uploadingUuids = new Set<string>()
      let notUploaded = false
      let cursor: number | string = 0
      while (true) {
        stage = 'local-job-query'
        // Keyset pagination avoids skipping rows when the common Cron finishes earlier jobs.
        // Do not filter by userId: the upload belongs to the shared management VM.
        const rows = await this.zsLongJob.findAll({
          attributes: ['id', 'longJobUuid', 'data'],
          where: {
            id: { [SqlOp.gt]: cursor },
            jobName: VDDK_UPLOAD_JOB_NAME,
            resourceType: 'MigrationService',
            state: { [SqlOp.in]: ['RUNNING', 'CANCELING', 'SUSPENDED'] }
          },
          order: [['id', 'ASC']],
          limit: LOCAL_PAGE_SIZE
        })
        const uuids: string[] = []
        stage = 'local-job-metadata'
        for (const row of rows) {
          if (!/^\d+$/.test(String(row.id)) || BigInt(row.id) <= BigInt(cursor)) {
            throw new Error('Invalid VDDK job pagination cursor')
          }
          cursor = row.id
          const storedData: unknown = row.data
          const data: unknown = typeof storedData === 'string' ? JSON.parse(storedData) : storedData
          if (!isRecord(data)) {
            throw new Error('Invalid VDDK job metadata')
          }
          if (typeof data.type !== 'string') {
            throw new Error('Missing VDDK job type')
          }
          if (data.type !== 'ZMigrate') {
            continue
          }
          if (typeof data.vmInstanceUuid !== 'string' || !data.vmInstanceUuid) {
            throw new Error('Missing VDDK job management VM UUID')
          }
          if (data.vmInstanceUuid !== managementVmUuid) {
            continue
          }
          if (typeof row.longJobUuid !== 'string' || !row.longJobUuid) {
            throw new Error('Missing VDDK LongJob UUID')
          }
          if (!seenUuids.has(row.longJobUuid)) {
            seenUuids.add(row.longJobUuid)
            uuids.push(row.longJobUuid)
          }
        }

        if (uuids.length > 0) {
          stage = 'backend-job-query'
          const jobs = await this.queryJobsByUuid(uuids)
          stage = 'backend-job-state'
          for (const uuid of uuids) {
            const status = this.getJobUploadStatus(jobs.get(uuid))
            if (status === VddkUploadStatus.UPLOADING) {
              uploadingUuids.add(uuid)
            } else if (status === VddkUploadStatus.NOT_UPLOADED) {
              notUploaded = true
            }
          }
        }
        if (rows.length < LOCAL_PAGE_SIZE) {
          break
        }
      }

      // Cron marks a missing backend job UNKNOWN and removes it from the pending set.
      // Recheck the latest relevant UNKNOWN association alongside all pending jobs; a
      // missing historical job cannot hide a later successful replacement upload.
      stage = 'latest-job-query'
      const latestUnknownUuid = await this.findLatestUnknownJobUuid(managementVmUuid)
      if (latestUnknownUuid && !seenUuids.has(latestUnknownUuid)) {
        stage = 'latest-backend-job-query'
        const latestJobs = await this.queryJobsByUuid([latestUnknownUuid])
        stage = 'latest-backend-job-state'
        const status = this.getJobUploadStatus(latestJobs.get(latestUnknownUuid))
        if (status === VddkUploadStatus.UPLOADING) {
          uploadingUuids.add(latestUnknownUuid)
        } else if (status === VddkUploadStatus.NOT_UPLOADED) {
          notUploaded = true
        }
      }
      if (uploadingUuids.size > 1) {
        this.logger.warn({
          event: 'multiple-vddk-uploads',
          managementVmUuid,
          longJobUuids: [...uploadingUuids]
        })
      }
      if (uploadingUuids.size > 0) {
        return VddkUploadStatus.UPLOADING
      }
      if (notUploaded) {
        return VddkUploadStatus.NOT_UPLOADED
      }
      stage = 'uploaded-result'
      if (typeof vddkUploaded !== 'boolean') {
        throw new Error('Missing VDDK uploaded result')
      }
      return vddkUploaded ? VddkUploadStatus.UPLOADED : VddkUploadStatus.NOT_UPLOADED
    } catch (error: unknown) {
      this.logger.warn({
        event: 'vddk-upload-status-unavailable',
        managementVmUuid,
        stage,
        // Never log jobData, upload URLs, credentials or backend response bodies.
        reason: error instanceof Error ? error.name : 'UnknownError'
      })
      return VddkUploadStatus.UNAVAILABLE
    }
  }

  private getJobUploadStatus(job: LongJobInventory | undefined): VddkUploadStatus | undefined {
    if (!job) {
      return VddkUploadStatus.NOT_UPLOADED
    }
    switch (job.state) {
      case LongJobState.Waiting:
      case LongJobState.Running:
        return VddkUploadStatus.UPLOADING
      case LongJobState.Suspended:
      case LongJobState.Canceling:
        return VddkUploadStatus.NOT_UPLOADED
      case LongJobState.Succeeded:
      case LongJobState.Failed:
      case LongJobState.Canceled:
        return undefined
      default:
        throw new Error('Unknown VDDK LongJob state')
    }
  }

  private async findLatestUnknownJobUuid(managementVmUuid: string): Promise<string | undefined> {
    let cursor: number | string | undefined
    while (true) {
      const rows = await this.zsLongJob.findAll({
        attributes: ['id', 'longJobUuid', 'data', 'state'],
        where: {
          jobName: VDDK_UPLOAD_JOB_NAME,
          resourceType: 'MigrationService',
          ...(cursor === undefined ? {} : { id: { [SqlOp.lt]: cursor } })
        },
        order: [['id', 'DESC']],
        limit: LOCAL_PAGE_SIZE
      })
      for (const row of rows) {
        if (
          !/^\d+$/.test(String(row.id)) ||
          (cursor !== undefined && BigInt(row.id) >= BigInt(cursor))
        ) {
          throw new Error('Invalid latest VDDK job pagination cursor')
        }
        cursor = row.id
        const storedData: unknown = row.data
        const data: unknown = typeof storedData === 'string' ? JSON.parse(storedData) : storedData
        if (!isRecord(data) || typeof data.type !== 'string') {
          throw new Error('Invalid latest VDDK job metadata')
        }
        if (data.type !== 'ZMigrate') {
          continue
        }
        if (typeof data.vmInstanceUuid !== 'string' || !data.vmInstanceUuid) {
          throw new Error('Missing latest VDDK job management VM UUID')
        }
        if (data.vmInstanceUuid !== managementVmUuid) {
          continue
        }
        if (row.state !== 'UNKNOWN') {
          return undefined
        }
        if (typeof row.longJobUuid !== 'string' || !row.longJobUuid) {
          throw new Error('Missing latest VDDK LongJob UUID')
        }
        return row.longJobUuid
      }
      if (rows.length < LOCAL_PAGE_SIZE) {
        return undefined
      }
    }
  }

  private async queryJobsByUuid(uuids: string[]): Promise<Map<string, LongJobInventory>> {
    const jobs = new Map<string, LongJobInventory>()
    const requested = new Set(uuids)
    let start = 0
    while (true) {
      // The SDK preserves the current request's session and backend authorization.
      const result = await this.queryLongJobAction.call(
        {
          conditions: [{ key: 'uuid', op: Op.in, values: uuids }],
          fields: ['uuid', 'state'],
          start,
          limit: REMOTE_PAGE_SIZE,
          sortBy: 'uuid',
          sortDirection: 'asc'
        },
        {},
        false
      )
      const inventories: unknown = result?.inventories
      if (!Array.isArray(inventories)) {
        throw new Error('Invalid VDDK LongJob query response')
      }
      for (const inventory of inventories) {
        if (
          !isRecord(inventory) ||
          typeof inventory.uuid !== 'string' ||
          !requested.has(inventory.uuid) ||
          typeof inventory.state !== 'string' ||
          jobs.has(inventory.uuid)
        ) {
          throw new Error('Invalid VDDK LongJob inventory')
        }
        jobs.set(inventory.uuid, inventory as LongJobInventory)
      }
      if (inventories.length < REMOTE_PAGE_SIZE) {
        break
      }
      start += inventories.length
      if (start > uuids.length) {
        throw new Error('Invalid VDDK LongJob query pagination')
      }
    }
    return jobs
  }
}
