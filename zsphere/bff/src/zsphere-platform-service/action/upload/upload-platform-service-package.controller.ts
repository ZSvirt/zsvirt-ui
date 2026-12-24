import { Controller, Get, Param, Post, Req, Res } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { BaseUploadPackageController } from '@/common/upload-package/base-upload-package.controller'
import {
  type AcknowledgeUploadChunkPayload,
  type UploadSessionType
} from '@/upload-session/upload-session.service'

import { UploadPlatformServicePackageExecutor } from './upload-platform-service-package.executor'

type PlatformServiceUploadRequest = Pick<FastifyRequest, 'headers'>

function getUploadHeader(request: PlatformServiceUploadRequest, name: string): string | undefined {
  const value = request.headers[name.toLowerCase()] ?? request.headers[name]
  if (Array.isArray(value)) {
    return value[0]
  }
  return typeof value === 'string' ? value : undefined
}

function getUploadChunkRange(
  request: PlatformServiceUploadRequest
): AcknowledgeUploadChunkPayload | undefined {
  const contentRange = getUploadHeader(request, 'content-range')
  if (!contentRange) {
    return undefined
  }
  const match = /^bytes\s+(\d+)-(\d+)\/(\d+)$/.exec(contentRange.trim())
  if (!match) {
    return undefined
  }
  const start = Number(match[1])
  const inclusiveEnd = Number(match[2])
  const total = Number(match[3])
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(inclusiveEnd) ||
    !Number.isSafeInteger(total) ||
    start < 0 ||
    inclusiveEnd < start ||
    inclusiveEnd >= total
  ) {
    return undefined
  }
  return {
    start,
    end: inclusiveEnd + 1
  }
}

@Controller('api')
export class UploadPlatformServicePackageController extends BaseUploadPackageController {
  constructor(private readonly executor: UploadPlatformServicePackageExecutor) {
    super()
  }

  protected override get uploadTypes(): UploadSessionType[] {
    return ['platformServicePackage']
  }

  @Post('uploadPlatformServicePackage')
  transition(@Req() request: FastifyRequest, @Res() response: FastifyReply): Promise<void> {
    return this.uploadProxyService.proxyUpload({
      request,
      response,
      uploadTypes: this.uploadTypes,
      fileSizeHeaderName: this.fileSizeHeaderName,
      forwardHeaderNames: this.forwardHeaderNames,
      onBackendResponse: () => {
        const sessionId = getUploadHeader(request, 'x-session-id')
        const longJobUuid = getUploadHeader(request, 'job-id')
        const acknowledgedRange = getUploadChunkRange(request)
        if (!sessionId || !longJobUuid || !acknowledgedRange) {
          return
        }
        return this.executor.acknowledgeChunk(sessionId, longJobUuid, acknowledgedRange)
      }
    })
  }

  @Get('uploadPlatformServicePackagehashcheck/:hash')
  platformServiceFileUploadCheck(@Param('hash') _hash: string): Promise<Record<string, unknown>> {
    return Promise.resolve({})
  }

  @Post('uploadPlatformServicePackage/complete/:longJobUuid')
  async complete(
    @Param('longJobUuid') longJobUuid: string,
    @Req() request: FastifyRequest
  ): Promise<void> {
    await this.executor.complete(getUploadHeader(request, 'x-session-id') ?? '', longJobUuid)
  }
}
