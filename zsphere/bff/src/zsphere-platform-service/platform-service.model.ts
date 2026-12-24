import { Field, Int, ObjectType } from '@nestjs/graphql'

import type { GetZlrUninstallPrecheckResult } from '@/api/zstack/GetZlrUninstallPrecheckAction'

export type PlatformServiceType = 'ZCenter' | 'ZLR'

export type PlatformServiceHealthStatus = 'Unknown' | 'Checking' | 'Healthy' | 'Unhealthy'

@ObjectType()
export class ZlrUninstallPrecheck implements GetZlrUninstallPrecheckResult {
  @Field(() => Boolean)
  canShutdown: boolean

  @Field(() => Boolean)
  hasReplicationTasks: boolean

  @Field(() => Int)
  replicationTaskCount: number
}

export type PlatformServiceCardStatus =
  | 'not-installed'
  | 'uploading'
  | 'upload-failed'
  | 'package-uploaded'
  | 'deploying'
  | 'deployed'
  | 'deploy-failed'
  | 'undeploying'
  | 'undeployed'

@ObjectType()
export class PlatformServiceCard {
  @Field(() => String)
  serviceType: PlatformServiceType

  @Field(() => String)
  name: string

  @Field(() => String)
  description: string

  @Field(() => String)
  status: PlatformServiceCardStatus

  @Field(() => String)
  healthStatus: PlatformServiceHealthStatus

  @Field(() => String)
  entryPath: string

  @Field(() => String)
  overviewPath: string

  @Field(() => String, { nullable: true })
  version?: string

  @Field(() => String, { nullable: true })
  packageUuid?: string

  @Field(() => String, { nullable: true })
  packageName?: string

  @Field(() => String, { nullable: true })
  instanceUuid?: string

  @Field(() => String, { nullable: true })
  instanceName?: string

  @Field(() => String, { nullable: true })
  managementAddress?: string

  @Field(() => String, { nullable: true })
  lastError?: string

  @Field(() => String, { nullable: true })
  operationState?: string

  @Field(() => String, { nullable: true })
  currentStage?: string

  @Field(() => Number, { nullable: true })
  progress?: number

  @Field(() => String, { nullable: true })
  currentStep?: string

  @Field(() => String, { nullable: true })
  updatedAt?: string
}

@ObjectType()
export class PlatformServiceVmInstance {
  @Field(() => String, { nullable: true })
  uuid?: string

  @Field(() => String, { nullable: true })
  name?: string

  @Field(() => String, { nullable: true })
  state?: string

  @Field(() => String, { nullable: true })
  type?: string

  @Field(() => String, { nullable: true })
  hypervisorType?: string

  @Field(() => String, { nullable: true })
  platform?: string

  @Field(() => String, { nullable: true })
  hostUuid?: string

  @Field(() => String, { nullable: true })
  defaultIp?: string

  @Field(() => String, { nullable: true })
  ipAddress?: string

  @Field(() => String, { nullable: true })
  netmask?: string

  @Field(() => String, { nullable: true })
  gateway?: string

  @Field(() => String, { nullable: true })
  dataCenter?: string

  @Field(() => String, { nullable: true })
  runningLocation?: string

  @Field(() => String, { nullable: true })
  storageLocation?: string

  @Field(() => String, { nullable: true })
  distributedPortGroup?: string

  @Field(() => Int, { nullable: true })
  cpuNum?: number

  @Field(() => Number, { nullable: true })
  memorySize?: number
}
