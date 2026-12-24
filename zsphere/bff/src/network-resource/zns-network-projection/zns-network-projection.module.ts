import { Module } from '@nestjs/common'

import { ZStackApiModule } from '@/api/zstack/zstack-api.module'

import { ZnsMutationGuardService } from './zns-mutation-guard.service'

@Module({
  imports: [ZStackApiModule],
  providers: [ZnsMutationGuardService],
  exports: [ZnsMutationGuardService]
})
export class ZnsNetworkProjectionModule {}
