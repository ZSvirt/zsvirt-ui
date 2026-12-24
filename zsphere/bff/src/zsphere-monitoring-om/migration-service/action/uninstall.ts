import { Inject } from '@nestjs/common'
import { Args, Field, InputType, Mutation } from '@nestjs/graphql'

import { CleanSoftwarePackageAction } from '@/api/zstack/CleanSoftwarePackageAction'
import { UninstallSoftwarePackageAction } from '@/api/zstack/UninstallSoftwarePackageAction'
import { ActionService } from '@/base/action-service'
import { ActionInput, ActionResult } from '@/common/model/action.model'
import { NginxService } from '@/common/nginx'

const UNINSTALL_PACKAGE_MISMATCH_MESSAGE = '当前迁移服务安装包已变更，请刷新后重试'

@InputType()
class UninstallMigrationServicePayload {
  @Field(() => String, { description: '安装包 UUID' })
  uuid: string
}

@InputType()
class UninstallMigrationServiceInput {
  @Field(() => UninstallMigrationServicePayload)
  payload: UninstallMigrationServicePayload

  @Field(() => ActionInput)
  action: ActionInput
}

export class UninstallMigrationServiceService extends ActionService {
  @Inject() private readonly uninstallSoftwarePackageAction: UninstallSoftwarePackageAction
  @Inject() private readonly cleanSoftwarePackageAction: CleanSoftwarePackageAction
  @Inject() private readonly nginxService: NginxService

  @Mutation(() => ActionResult)
  uninstallMigrationService(@Args('input') input: UninstallMigrationServiceInput) {
    const actionId = input.action.actionId

    this.actionHelper(
      input,
      'MigrationService',
      async (payload: UninstallMigrationServicePayload, taskId: string) => {
        const packageUuid = this.requirePackageUuid(payload.uuid)

        await this.uninstallSoftwarePackageAction.call({ uuid: packageUuid }, { actionId, taskId })
        await this.nginxService.cleanupProxy('zmigrate')
        await this.cleanSoftwarePackageAction.call({ uuid: packageUuid }, { actionId, taskId })

        return { id: packageUuid }
      }
    )

    return { actionId }
  }

  private requirePackageUuid(uuid: string): string {
    if (typeof uuid !== 'string' || uuid.trim() === '') {
      throw new Error(UNINSTALL_PACKAGE_MISMATCH_MESSAGE)
    }
    return uuid.trim()
  }
}

export { UNINSTALL_PACKAGE_MISMATCH_MESSAGE }
