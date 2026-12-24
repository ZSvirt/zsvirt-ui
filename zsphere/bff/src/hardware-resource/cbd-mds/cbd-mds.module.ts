import { Module } from '@nestjs/common'

import { PrimaryStorageModule } from '../primary-storage/primary-storage.module'
import { CbdMdsActionModule } from './action/_module'
import { CbdMdsResolver } from './cbd-mds.resolver'
import { CbdMdsService } from './cbd-mds.service'

@Module({
  imports: [CbdMdsActionModule, PrimaryStorageModule],
  providers: [CbdMdsService, CbdMdsResolver]
})
export class CbdMdsModule {}
