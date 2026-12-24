import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'

import { ErrorCollectService } from './error-collect.service'

@Controller('api/error-collect')
export class ErrorCollectController {
  constructor(private readonly errorCollectService: ErrorCollectService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  collect(@Body() payload: unknown): Promise<string> {
    return this.errorCollectService.collect(payload)
  }
}
