import { HttpModule } from '@nestjs/axios'
import { Module } from '@nestjs/common'

import { BackendAdminSessionGuard } from './backend-admin-session.guard'
import { CubeConfigController } from './cube-config.controller'
import { CubeConfigService } from './cube-config.service'
import { BootstrapResolver, CubeResolver, SdsResolver } from './cube.resolver'
import { CubeService } from './cube.service'
import { GetSdsInfoAction } from './GetSdsVersionAction'

@Module({
  imports: [HttpModule],
  controllers: [CubeConfigController],
  providers: [
    CubeResolver,
    CubeService,
    BootstrapResolver,
    GetSdsInfoAction,
    SdsResolver,
    CubeConfigService,
    BackendAdminSessionGuard
  ],
  exports: [CubeService, BackendAdminSessionGuard]
})
export class CubeModule {}
