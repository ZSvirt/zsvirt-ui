import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UseGuards
} from '@nestjs/common'

import { BackendAdminSessionGuard } from './backend-admin-session.guard'
import { CubeConfigService } from './cube-config.service'
import { CubeService } from './cube.service'

@Controller('api/cube/config')
export class CubeConfigController {
  constructor(
    private readonly cubeConfigService: CubeConfigService,
    private readonly cubeService: CubeService
  ) {}

  @Get()
  async getConfig() {
    return { success: true, data: await this.cubeService.getCubeState() }
  }

  @Post()
  @HttpCode(200)
  @UseGuards(BackendAdminSessionGuard)
  async updateConfig(@Body() body: unknown) {
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      !('forceCube' in body) ||
      typeof body.forceCube !== 'boolean'
    ) {
      throw new BadRequestException('Expected exactly one boolean field: forceCube')
    }
    await this.cubeConfigService.setForceCube(body.forceCube)
    return this.getConfig()
  }
}
