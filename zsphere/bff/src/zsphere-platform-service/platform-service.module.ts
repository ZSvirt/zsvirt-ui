import { Module } from '@nestjs/common'

import { PlatformServiceActionModule } from './action/_module'
import {
  PlatformServiceResolver,
  PlatformServiceVmInstanceResolver
} from './platform-service.resolver'
import { PlatformServiceQueryModule } from './query/_module'

@Module({
  imports: [PlatformServiceQueryModule, PlatformServiceActionModule],
  providers: [PlatformServiceResolver, PlatformServiceVmInstanceResolver]
})
export class PlatformServiceModule {}
