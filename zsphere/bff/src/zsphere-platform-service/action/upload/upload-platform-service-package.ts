import { Inject, Injectable } from '@nestjs/common'
import { Args, Mutation } from '@nestjs/graphql'

import { ActionService } from '@/base/action-service'

import { PlatformServiceUploadLongJobService } from './platform-service-upload-long-job.service'
import {
  UploadPlatformServicePackageInput,
  UploadPlatformServicePackageResult
} from './upload-platform-service-package.model'

@Injectable()
export class UploadPlatformServicePackageService extends ActionService {
  @Inject() private readonly longJobService: PlatformServiceUploadLongJobService

  @Mutation(() => UploadPlatformServicePackageResult)
  uploadPlatformServicePackage(
    @Args('input') input: UploadPlatformServicePackageInput
  ): Promise<UploadPlatformServicePackageResult> {
    return this.longJobService.uploadPlatformServicePackage(input, this.getSessionId())
  }
}
