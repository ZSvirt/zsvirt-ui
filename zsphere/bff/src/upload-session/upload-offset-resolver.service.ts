import { Injectable } from '@nestjs/common'

import { GetUploadSoftwarePackageJobDetailsAction } from '@/api/zstack/GetUploadSoftwarePackageJobDetailsAction'
import { ZsHttpService } from '@/common/trans/zs-http-service/zs-http-service.service'
import {
  resolveUploadPackageArtifactUuid,
  resolveUploadPackageUploadUrl
} from '@/common/upload-package/upload-package-target'

import type { UploadSessionDto } from './upload-session.service'

type UploadOffsetRemoteRecord = Record<string, unknown> & {
  existingJobDetails?: Array<Record<string, unknown>>
}
type UploadOffsetResolveSession = Pick<
  UploadSessionDto,
  'uploadType' | 'hash' | 'longJobUuid' | 'uploadUrl' | 'artifactUuid'
>

export interface UploadOffsetResolveResult {
  longJobUuid?: string
  offset: number
  uploadUrl?: string
  artifactUuid?: string
}

@Injectable()
export class UploadOffsetResolverService {
  constructor(
    private readonly zsHttpService: ZsHttpService,
    private readonly getUploadSoftwarePackageJobDetailsAction: GetUploadSoftwarePackageJobDetailsAction
  ) {}

  async resolve(session: UploadOffsetResolveSession): Promise<UploadOffsetResolveResult> {
    const response = await this.fetchRemoteUploadDetails(session)
    const details = this.flattenUploadDetails(response)
    const result = {
      longJobUuid: this.toStringValue(details.longJobUuid) ?? session.longJobUuid,
      offset: this.normalizeOffset(details.offset),
      uploadUrl: this.resolveUploadUrl(details, session),
      artifactUuid: this.resolveArtifactUuid(details, session)
    }

    return result
  }

  private async fetchRemoteUploadDetails(
    session: Pick<UploadSessionDto, 'uploadType' | 'hash' | 'longJobUuid'>
  ): Promise<UploadOffsetRemoteRecord> {
    if (session.uploadType === 'image') {
      const endpoint = `/images/upload-job/details/${session.hash}`
      const response = await this.zsHttpService.get(endpoint)
      const data = this.asRecord(response?.data)
      return data
    }

    const response = await this.getUploadSoftwarePackageJobDetailsAction.call({
      softwarePackageId: session.hash
    })
    const data = this.asRecord(response)
    return data
  }

  private flattenUploadDetails(response: UploadOffsetRemoteRecord): UploadOffsetRemoteRecord {
    const firstExistingJob = this.asRecord(response.existingJobDetails?.[0])
    return {
      ...response,
      ...firstExistingJob
    }
  }

  private resolveUploadUrl(
    details: UploadOffsetRemoteRecord,
    session: UploadOffsetResolveSession
  ): string | undefined {
    if (session.uploadType === 'image') {
      return this.toStringValue(details.imageUploadUrl)
    }
    return resolveUploadPackageUploadUrl(details) ?? session.uploadUrl
  }

  private resolveArtifactUuid(
    details: UploadOffsetRemoteRecord,
    session: UploadOffsetResolveSession
  ): string | undefined {
    if (session.uploadType === 'image') {
      return this.toStringValue(details.imageUuid)
    }
    return resolveUploadPackageArtifactUuid(details) ?? session.artifactUuid
  }

  private normalizeOffset(value: unknown): number {
    const offset = Number(value)
    if (!Number.isFinite(offset) || offset < 0) {
      return 0
    }
    return offset
  }

  private toStringValue(value: unknown): string | undefined {
    return typeof value === 'string' && value ? value : undefined
  }

  private asRecord(value: unknown): UploadOffsetRemoteRecord {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as UploadOffsetRemoteRecord
    }
    return {}
  }
}
