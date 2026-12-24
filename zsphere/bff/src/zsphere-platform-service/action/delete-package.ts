import { Inject, Injectable } from '@nestjs/common'
import { Args, Field, InputType, Mutation } from '@nestjs/graphql'

import { DeletePlatformServicePackageAction } from '@/api/zstack/DeletePlatformServicePackageAction'
import { ActionService } from '@/base/action-service'
import { Logger } from '@/common/logger/logger.decorator'
import type { ZSLoggerService } from '@/common/logger/logger.service'
import { ActionInput, ActionResult } from '@/common/model/action.model'
import { UploadSessionService } from '@/upload-session/upload-session.service'

import { requirePlatformServiceType } from '../platform-service.mapper'

@InputType()
export class DeletePlatformServicePackagePayload {
  @Field(() => String)
  serviceType: string

  @Field(() => String)
  packageUuid: string
}

@InputType()
export class DeletePlatformServicePackageInput {
  @Field(() => DeletePlatformServicePackagePayload)
  payload: DeletePlatformServicePackagePayload

  @Field(() => ActionInput)
  action: ActionInput
}

@Injectable()
export class DeletePlatformServicePackageService extends ActionService {
  @Inject() private readonly deletePackageAction: DeletePlatformServicePackageAction
  @Inject() private readonly uploadSessionService: UploadSessionService

  @Logger(DeletePlatformServicePackageService.name)
  private readonly uploadSessionLogger?: ZSLoggerService

  @Mutation(() => ActionResult)
  deletePlatformServicePackage(@Args('input') input: DeletePlatformServicePackageInput) {
    const actionId = input.action.actionId

    void this.actionHelper(
      input,
      'PlatformService',
      async (payload: DeletePlatformServicePackagePayload, taskId: string) => {
        requirePlatformServiceType(payload.serviceType)
        await this.deletePackageAction.call({ uuid: payload.packageUuid }, { actionId, taskId })
        await this.cancelUploadSessionsAfterPackageDeleted(payload.packageUuid)

        return {
          id: payload.packageUuid
        }
      },
      { resourceUuids: [input.payload.packageUuid] }
    )

    return { actionId }
  }

  private async cancelUploadSessionsAfterPackageDeleted(packageUuid: string): Promise<void> {
    try {
      await this.uploadSessionService.cancelUploadSessionsByArtifact(
        'platformServicePackage',
        packageUuid,
        'Platform service package has been deleted; upload session cannot resume.'
      )
    } catch (error) {
      this.uploadSessionLogger?.warnJson({
        type: 'uploadResume',
        stage: 'platform-service-package-session-cancel-failed',
        packageUuid,
        message: error instanceof Error ? error.message : String(error)
      })
    }
  }
}
