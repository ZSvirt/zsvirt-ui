import { Module } from '@nestjs/common'

import { PrimaryStorageModule } from '@/hardware-resource/primary-storage/primary-storage.module'

import { AddCbdMdsService } from './add-cbd-mds'
import { DeleteCbdMdsService } from './delete-cbd-mds'
import { UpdateCbdMdsService } from './update-cbd-mds'

@Module({
  imports: [PrimaryStorageModule],
  providers: [AddCbdMdsService, UpdateCbdMdsService, DeleteCbdMdsService],
  exports: []
})
export class CbdMdsActionModule {}
