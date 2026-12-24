import { Inject } from '@nestjs/common'
import { Mutation, Args, InputType, Field } from '@nestjs/graphql'

import { ActionInfo } from '@/api/zstack/base/types'
import { ReconnectPrimaryStorageAction } from '@/api/zstack/ReconnectPrimaryStorageAction'
import { UpdateExternalPrimaryStorageAction } from '@/api/zstack/UpdateExternalPrimaryStorageAction'
import { ActionService } from '@/base/action-service'
import { ActionInput, ActionResult } from '@/common/model/action.model'
import { callExternalPrimaryStorageActionWithEncryptedRecord } from '@/hardware-resource/primary-storage/action/external-primary-storage-request-record'

import { ActionExternalPrimaryStoragePoolPayload } from '../external-primary-storage-pool.model'

@InputType()
class UpdateExternalPrimaryStoragePoolInput {
  @Field(() => ActionExternalPrimaryStoragePoolPayload)
  payload: ActionExternalPrimaryStoragePoolPayload

  @Field(() => ActionInput)
  action: ActionInput
}

export class UpdateExternalPrimaryStoragePoolService extends ActionService {
  @Inject()
  updateExternalPrimaryStoragePoolAction: UpdateExternalPrimaryStorageAction
  @Inject()
  reconnectPrimaryStorageAction: ReconnectPrimaryStorageAction

  @Mutation(() => ActionResult)
  updateExternalPrimaryStoragePool(@Args('input') input: UpdateExternalPrimaryStoragePoolInput) {
    const actionId = input.action.actionId

    this.actionHelper(input, 'PrimaryStorageVO', async (payload, taskId) => {
      return await this._action(payload, { taskId, actionId })
    })
    return { actionId }
  }

  async _action(payload: ActionExternalPrimaryStoragePoolPayload, actionInfo: ActionInfo) {
    const { config, ...params } = payload

    const _config = JSON.stringify(config)
    const result = await callExternalPrimaryStorageActionWithEncryptedRecord(
      this.updateExternalPrimaryStoragePoolAction,
      UpdateExternalPrimaryStorageAction.name,
      Object.assign(params, { config: _config }),
      actionInfo
    )
    if (params.url) {
      await this.reconnectPrimaryStorageAction.call({ uuid: params.uuid }, actionInfo)
    }

    return {
      id: actionInfo.actionId,
      inventory: result.inventory
    }
  }
}
