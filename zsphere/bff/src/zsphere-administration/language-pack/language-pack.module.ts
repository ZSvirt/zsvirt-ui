import { Module } from '@nestjs/common'

import { CubeModule } from '@/cube/cube.module'

import { LanguagePackStore } from './language-pack-store'
import { LanguagePackController } from './language-pack.controller'
import { LanguagePackService } from './language-pack.service'

@Module({
  imports: [CubeModule],
  controllers: [LanguagePackController],
  providers: [LanguagePackService, LanguagePackStore]
})
export class LanguagePackModule {}
