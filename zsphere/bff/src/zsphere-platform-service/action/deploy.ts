import { Inject, Injectable } from '@nestjs/common'
import { Args, Field, InputType, Int, Mutation } from '@nestjs/graphql'

import {
  DeployPlatformServiceAction,
  type DeployPlatformServiceActionParam
} from '@/api/zstack/DeployPlatformServiceAction'
import { ActionService } from '@/base/action-service'
import { ActionInput, ActionResult } from '@/common/model/action.model'

import {
  buildPlatformServiceCardFromInventory,
  omitUndefined,
  requirePlatformServiceType
} from '../platform-service.mapper'

const DEFAULT_PLATFORM_SERVICE_ALLOCATOR_STRATEGY = 'LeastVmPreferredHostAllocatorStrategy'

function optionalString(value?: string): string | undefined {
  return value?.trim().length ? value : undefined
}

function normalizeDeployLanguage(language?: string): string | undefined {
  const value = optionalString(language)
  if (!value) {
    return undefined
  }
  if (['en-US', 'en_US'].includes(value)) {
    return 'en_US'
  }
  if (['zh-CN', 'zh_CN'].includes(value)) {
    return 'zh_CN'
  }
  return value
}

@InputType()
export class DeployPlatformServicePayload {
  @Field(() => String)
  serviceType: string

  @Field(() => String)
  packageUuid: string

  @Field(() => String)
  name: string

  @Field(() => String)
  clusterUuid: string

  @Field(() => [String])
  l3NetworkUuids: string[]

  @Field(() => Int)
  cpuNum: number

  @Field(() => Number)
  memorySize: number

  @Field(() => String, { nullable: true })
  zoneUuid?: string

  @Field(() => String, { nullable: true })
  hostUuid?: string

  @Field(() => String, { nullable: true })
  primaryStorageUuid?: string

  @Field(() => String, { nullable: true })
  primaryStorageUuidForRootVolume?: string

  @Field(() => String, { nullable: true })
  portGroupUuid?: string

  @Field(() => Number, { nullable: true })
  diskSize?: number

  @Field(() => String, { nullable: true })
  ipAllocationMode?: string

  @Field(() => String, { nullable: true })
  ipAddress?: string

  @Field(() => String, { nullable: true })
  staticIp?: string

  @Field(() => String, { nullable: true })
  netmask?: string

  @Field(() => String, { nullable: true })
  gateway?: string

  @Field(() => String, { nullable: true })
  allocatorStrategy?: string

  @Field(() => String, { nullable: true })
  language?: string
}

@InputType()
export class DeployPlatformServiceInput {
  @Field(() => DeployPlatformServicePayload)
  payload: DeployPlatformServicePayload

  @Field(() => ActionInput)
  action: ActionInput
}

@Injectable()
export class DeployPlatformServiceService extends ActionService {
  @Inject() private readonly deployAction: DeployPlatformServiceAction

  @Mutation(() => ActionResult)
  deployPlatformService(@Args('input') input: DeployPlatformServiceInput) {
    const actionId = input.action.actionId

    void this.actionHelper(
      input,
      'PlatformService',
      async (payload: DeployPlatformServicePayload, taskId: string) => {
        const serviceType = requirePlatformServiceType(payload.serviceType)
        const l3NetworkUuids = payload.l3NetworkUuids.filter(uuid => Boolean(uuid?.trim().length))
        if (!l3NetworkUuids.length) {
          throw new Error('Missing platform service deployment network.')
        }

        const deployParams = omitUndefined({
          packageUuid: payload.packageUuid,
          name: payload.name,
          zoneUuid: optionalString(payload.zoneUuid),
          clusterUuid: payload.clusterUuid,
          hostUuid: optionalString(payload.hostUuid),
          cpuNum: payload.cpuNum,
          memorySize: payload.memorySize,
          diskSize: payload.diskSize,
          primaryStorageUuid: optionalString(payload.primaryStorageUuid),
          primaryStorageUuidForRootVolume: optionalString(
            payload.primaryStorageUuidForRootVolume ?? payload.primaryStorageUuid
          ),
          l3NetworkUuid: l3NetworkUuids[0],
          l3NetworkUuids,
          portGroupUuid: optionalString(payload.portGroupUuid),
          ipAllocationMode: optionalString(payload.ipAllocationMode),
          ipAddress: optionalString(payload.ipAddress),
          staticIp: optionalString(payload.staticIp ?? payload.ipAddress),
          netmask: optionalString(payload.netmask),
          gateway: optionalString(payload.gateway),
          language: normalizeDeployLanguage(payload.language),
          allocatorStrategy:
            optionalString(payload.allocatorStrategy) ?? DEFAULT_PLATFORM_SERVICE_ALLOCATOR_STRATEGY
        }) as DeployPlatformServiceActionParam
        const result = await this.deployAction.call(deployParams, { actionId, taskId })
        const card = buildPlatformServiceCardFromInventory(serviceType, {
          packages: [],
          instances: [result.inventory]
        })

        return {
          id: card?.instanceUuid ?? payload.packageUuid,
          inventory: card
        }
      },
      { resourceUuids: [input.payload.packageUuid] }
    )

    return { actionId }
  }
}
