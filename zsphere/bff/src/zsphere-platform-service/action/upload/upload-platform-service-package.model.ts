import { Field, InputType, ObjectType } from '@nestjs/graphql'

import { ActionInput, ActionResult } from '@/common/model/action.model'

import { PlatformServiceCard } from '../../platform-service.model'

@InputType()
export class UploadPlatformServicePackagePayload {
  @Field(() => String)
  serviceType: string

  @Field(() => String, { nullable: true })
  name?: string

  @Field(() => String, { nullable: true })
  packageName?: string

  @Field(() => String, { nullable: true })
  backupStorageUuid?: string

  @Field(() => String)
  url: string

  @Field(() => String, { nullable: true })
  version?: string

  @Field(() => String, { nullable: true })
  hash?: string

  @Field(() => String, { nullable: true })
  fileName?: string

  @Field(() => Number, { nullable: true })
  fileSize?: number

  @Field(() => Number, { nullable: true })
  lastModified?: number
}

@InputType()
export class UploadPlatformServicePackageInput {
  @Field(() => UploadPlatformServicePackagePayload)
  payload: UploadPlatformServicePackagePayload

  @Field(() => ActionInput)
  action: ActionInput
}

@ObjectType()
export class UploadPlatformServicePackageResult extends ActionResult {
  @Field(() => String, { nullable: true })
  longJobUuid?: string

  @Field(() => String, { nullable: true })
  packageUuid?: string

  @Field(() => String, { nullable: true })
  jobResult?: string

  @Field(() => String, { nullable: true })
  transit?: string

  @Field(() => String, { nullable: true })
  uploadFileUrl?: string

  @Field(() => PlatformServiceCard, { nullable: true })
  platformService?: PlatformServiceCard
}
