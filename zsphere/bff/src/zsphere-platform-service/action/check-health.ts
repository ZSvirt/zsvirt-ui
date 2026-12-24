import { Inject, Injectable } from '@nestjs/common'
import { Args, Field, InputType, Mutation } from '@nestjs/graphql'

import { CheckPlatformServiceHealthAction } from '@/api/zstack/CheckPlatformServiceHealthAction'
import { ActionService } from '@/base/action-service'
import { ActionInput, ActionResult } from '@/common/model/action.model'

import {
  buildPlatformServiceCardFromInventory,
  requirePlatformServiceType
} from '../platform-service.mapper'

@InputType()
export class CheckPlatformServiceHealthPayload {
  @Field(() => String)
  serviceType: string

  @Field(() => String)
  instanceUuid: string
}

@InputType()
export class CheckPlatformServiceHealthInput {
  @Field(() => CheckPlatformServiceHealthPayload)
  payload: CheckPlatformServiceHealthPayload

  @Field(() => ActionInput)
  action: ActionInput
}

@Injectable()
export class CheckPlatformServiceHealthService extends ActionService {
  @Inject() private readonly checkHealthAction: CheckPlatformServiceHealthAction

  @Mutation(() => ActionResult)
  checkPlatformServiceHealth(@Args('input') input: CheckPlatformServiceHealthInput) {
    const actionId = input.action.actionId

    void this.actionHelper(
      input,
      'PlatformService',
      async (payload: CheckPlatformServiceHealthPayload, taskId: string) => {
        const serviceType = requirePlatformServiceType(payload.serviceType)
        const result = await this.checkHealthAction.call(
          { uuid: payload.instanceUuid },
          { actionId, taskId }
        )
        const card = buildPlatformServiceCardFromInventory(serviceType, {
          packages: [],
          instances: result.inventory ? [result.inventory] : []
        })

        return {
          id: card?.instanceUuid ?? payload.instanceUuid,
          ...(card ? { inventory: card } : {})
        }
      },
      { resourceUuids: [input.payload.instanceUuid] }
    )

    return { actionId }
  }
}
