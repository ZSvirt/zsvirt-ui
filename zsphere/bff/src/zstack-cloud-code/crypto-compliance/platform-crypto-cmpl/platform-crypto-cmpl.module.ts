import { Module } from '@nestjs/common'

import { GlobalConfigQueryService } from '@/settings/global-config/global-config-query/global-config-query.service'

import { PlatformCryptoCmplResolver } from './platform-crypto-cmpl.resolver'
import { PlatformCryptoCmplService } from './platform-crypto-cmpl.service'

@Module({
  providers: [PlatformCryptoCmplResolver, PlatformCryptoCmplService, GlobalConfigQueryService],
  exports: [PlatformCryptoCmplService]
})
export class PlatformCryptoCmplModule {}
