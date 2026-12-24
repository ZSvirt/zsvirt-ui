import { Module } from '@nestjs/common'

import { CheckPlatformServiceHealthAction } from '@/api/zstack/CheckPlatformServiceHealthAction'
import { DeletePlatformServicePackageAction } from '@/api/zstack/DeletePlatformServicePackageAction'
import { DeployPlatformServiceAction } from '@/api/zstack/DeployPlatformServiceAction'
import { UndeployPlatformServiceAction } from '@/api/zstack/UndeployPlatformServiceAction'
import { ZStackApiModule } from '@/api/zstack/zstack-api.module'
import { UploadSessionModule } from '@/upload-session/upload-session.module'

import { CheckPlatformServiceHealthService } from './check-health'
import { DeletePlatformServicePackageService } from './delete-package'
import { DeployPlatformServiceService } from './deploy'
import { UndeployPlatformServiceService } from './undeploy'
import { PlatformServiceUploadModule } from './upload/_module'

@Module({
  imports: [ZStackApiModule, PlatformServiceUploadModule, UploadSessionModule],
  providers: [
    CheckPlatformServiceHealthAction,
    DeployPlatformServiceAction,
    UndeployPlatformServiceAction,
    DeletePlatformServicePackageAction,
    CheckPlatformServiceHealthService,
    DeployPlatformServiceService,
    UndeployPlatformServiceService,
    DeletePlatformServicePackageService
  ]
})
export class PlatformServiceActionModule {}
