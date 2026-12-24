import { Module } from '@nestjs/common'

import { ErrorCollectController } from './error-collect.controller'
import { ErrorCollectService } from './error-collect.service'

@Module({
  controllers: [ErrorCollectController],
  providers: [ErrorCollectService]
})
export class ErrorCollectModule {}
