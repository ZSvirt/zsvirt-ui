import { Inject, Injectable } from '@nestjs/common'
import { Args, Field, InputType, Mutation } from '@nestjs/graphql'

import { UndeployPlatformServiceAction } from '@/api/zstack/UndeployPlatformServiceAction'
import { ActionService } from '@/base/action-service'
import { ActionInput, ActionResult } from '@/common/model/action.model'

import {
  buildPlatformServiceCardFromInventory,
  getString,
  isRecord,
  requirePlatformServiceType
} from '../platform-service.mapper'

function isPlatformServiceInstanceNotFound(error: unknown): boolean {
  if (!isRecord(error)) {
    return false
  }
  const record = isRecord(error.error) ? error.error : error
  const message = [
    getString(record, 'details'),
    getString(record, 'i18nDetails'),
    getString(record, 'description'),
    getString(record, 'message')
  ]
    .filter(Boolean)
    .join(' ')

  return (
    getString(record, 'code') === 'SYS.1003' &&
    message.includes('APIUndeployPlatformServiceMsg') &&
    message.includes('PlatformServiceInstanceVO') &&
    message.includes('not found')
  )
}

@InputType()
export class UndeployPlatformServicePayload {
  @Field(() => String)
  serviceType: string

  @Field(() => String)
  instanceUuid: string
}

@InputType()
export class UndeployPlatformServiceInput {
  @Field(() => UndeployPlatformServicePayload)
  payload: UndeployPlatformServicePayload

  @Field(() => ActionInput)
  action: ActionInput
}

@Injectable()
export class UndeployPlatformServiceService extends ActionService {
  @Inject() private readonly undeployAction: UndeployPlatformServiceAction

  @Mutation(() => ActionResult)
  undeployPlatformService(@Args('input') input: UndeployPlatformServiceInput) {
    const actionId = input.action.actionId

    void this.actionHelper(
      input,
      'PlatformService',
      async (payload: UndeployPlatformServicePayload, taskId: string) => {
        const serviceType = requirePlatformServiceType(payload.serviceType)
        let inventory: unknown

        try {
          const result = await this.undeployAction.call(
            { uuid: payload.instanceUuid },
            { actionId, taskId }
          )
          inventory = result.inventory
        } catch (error) {
          if (!isPlatformServiceInstanceNotFound(error)) {
            throw error
          }
        }

        const card = buildPlatformServiceCardFromInventory(serviceType, {
          packages: [],
          instances: inventory ? [inventory] : []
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
