import { Module } from '@nestjs/common'

import { GetPlatformServiceInstancesAction } from '@/api/zstack/GetPlatformServiceInstancesAction'
import { GetPlatformServiceVmInstancesAction } from '@/api/zstack/GetPlatformServiceVmInstancesAction'
import { GetZlrUninstallPrecheckAction } from '@/api/zstack/GetZlrUninstallPrecheckAction'
import { QueryPlatformServicePackageAction } from '@/api/zstack/QueryPlatformServicePackageAction'
import { ZStackApiModule } from '@/api/zstack/zstack-api.module'

import { PlatformServiceQueryService } from './platform-service-query.service'
import { PlatformServiceVmInstanceQueryService } from './platform-service-vm-instance-query.service'

@Module({
  imports: [ZStackApiModule],
  providers: [
    QueryPlatformServicePackageAction,
    GetPlatformServiceInstancesAction,
    GetPlatformServiceVmInstancesAction,
    GetZlrUninstallPrecheckAction,
    PlatformServiceQueryService,
    PlatformServiceVmInstanceQueryService
  ],
  exports: [PlatformServiceQueryService, PlatformServiceVmInstanceQueryService]
})
export class PlatformServiceQueryModule {}
