import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res
} from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { LanguagePackService } from './language-pack.service'

@Controller('api/zsv/language-packs')
export class LanguagePackController {
  constructor(private readonly service: LanguagePackService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  catalog(@Req() request: FastifyRequest) {
    return this.service.catalog(request)
  }

  @Get('template')
  @Header('Cache-Control', 'no-store')
  async download(
    @Query('revision') revision: unknown,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply
  ) {
    const template = await this.service.download(revision, request)
    return reply
      .type('application/json; charset=utf-8')
      .header('X-ZSV-Template-Revision', template.templateRevision)
      .header('Content-Disposition', 'attachment; filename="template.json"')
      .send(template.raw)
  }

  @Post(':locale')
  @Header('Cache-Control', 'no-store')
  create(@Param('locale') locale: string, @Req() request: FastifyRequest) {
    return this.service.publish(locale, false, request)
  }

  @Put(':locale')
  @Header('Cache-Control', 'no-store')
  replace(@Param('locale') locale: string, @Req() request: FastifyRequest) {
    return this.service.publish(locale, true, request)
  }

  @Delete(':locale')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  remove(@Param('locale') locale: string, @Req() request: FastifyRequest) {
    return this.service.remove(locale, request)
  }

  @Get(':locale/messages')
  @Header('Cache-Control', 'no-store')
  messages(
    @Param('locale') locale: string,
    @Query('revision') revision: unknown,
    @Query('templateRevision') templateRevision: unknown,
    @Req() request: FastifyRequest
  ) {
    return this.service.messages(locale, revision, templateRevision, request)
  }
}
