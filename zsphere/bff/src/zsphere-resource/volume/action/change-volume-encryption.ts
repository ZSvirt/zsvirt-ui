import { Inject } from '@nestjs/common'
import { Args, Field, InputType, Mutation } from '@nestjs/graphql'

import {
  ChangeVolumeEncryptionAction,
  ChangeVolumeEncryptionResult
} from '@/api/zstack/ChangeVolumeEncryptionAction'
import { ActionService } from '@/base/action-service'
import { ActionInput, ActionResult } from '@/common/model/action.model'

@InputType()
export class ChangeVolumeEncryptionPayload {
  @Field(() => String)
  uuid: string

  @Field(() => Boolean)
  encrypted: boolean
}

@InputType()
export class ChangeVolumeEncryptionInput {
  @Field(() => [ChangeVolumeEncryptionPayload])
  payload: ChangeVolumeEncryptionPayload[]

  @Field(() => ActionInput)
  action: ActionInput
}

export class ChangeVolumeEncryptionService extends ActionService {
  @Inject() changeVolumeEncryptionAction: ChangeVolumeEncryptionAction

  @Mutation(() => ActionResult)
  changeVolumeEncryption(@Args('input') input: ChangeVolumeEncryptionInput) {
    const actionId = input.action.actionId
    this.actionHelper(
      input,
      'Volume',
      async (payload: ChangeVolumeEncryptionPayload, taskId: string) => {
        return await this.actionFn(payload, taskId, actionId)
      }
    )
    return { actionId }
  }

  async actionFn(
    payload: ChangeVolumeEncryptionPayload,
    taskId: string,
    actionId: string
  ) {
    const result: ChangeVolumeEncryptionResult =
      await this.changeVolumeEncryptionAction.call(
        {
          uuid: payload.uuid,
          encrypted: payload.encrypted
        },
        { actionId, taskId }
      )

    return {
      id: payload.uuid,
      fields: 'encrypted',
      inventory: result.inventory ?? {
        uuid: payload.uuid,
        encrypted: payload.encrypted
      }
    }
  }
}
