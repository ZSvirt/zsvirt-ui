import { Module } from '@nestjs/common'
import { SequelizeModule } from '@nestjs/sequelize'

import { UploadPlatformServicePackageAction } from '@/api/zstack/UploadPlatformServicePackageAction'
import { ZStackApiModule } from '@/api/zstack/zstack-api.module'
import { ZsLongJob } from '@/model/zs-long-job.model'
import { UploadSessionModule } from '@/upload-session/upload-session.module'

import { PlatformServiceUploadLongJobService } from './platform-service-upload-long-job.service'
import { PlatformServiceUploadSessionPolicy } from './platform-service-upload-session.policy'
import { UploadPlatformServicePackageService } from './upload-platform-service-package'
import { UploadPlatformServicePackageController } from './upload-platform-service-package.controller'
import { UploadPlatformServicePackageExecutor } from './upload-platform-service-package.executor'

@Module({
  imports: [ZStackApiModule, UploadSessionModule, SequelizeModule.forFeature([ZsLongJob])],
  providers: [
    UploadPlatformServicePackageAction,
    UploadPlatformServicePackageExecutor,
    PlatformServiceUploadLongJobService,
    PlatformServiceUploadSessionPolicy,
    UploadPlatformServicePackageService
  ],
  controllers: [UploadPlatformServicePackageController]
})
export class PlatformServiceUploadModule {}
