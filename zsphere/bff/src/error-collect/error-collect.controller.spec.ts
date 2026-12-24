import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { HttpStatus, Logger } from '@nestjs/common'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import { Test, TestingModule } from '@nestjs/testing'

import { ErrorCollectController } from './error-collect.controller'
import { ErrorCollectModule } from './error-collect.module'
import { ERROR_COLLECT_MAX_PAYLOAD_BYTES, ErrorCollectService } from './error-collect.service'

describe('ErrorCollectController', () => {
  const originalLoggingPath = process.env.LOGGING_PATH
  let app: NestFastifyApplication
  let testingModule: TestingModule
  let tempRoot: string

  beforeAll(async () => {
    tempRoot = await mkdtemp(join(tmpdir(), 'zsv-error-collect-http-'))
    process.env.LOGGING_PATH = join(tempRoot, 'logs')
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)

    testingModule = await Test.createTestingModule({
      imports: [ErrorCollectModule]
    }).compile()
    app = testingModule.createNestApplication<NestFastifyApplication>(new FastifyAdapter())
    await app.init()
  })

  afterAll(async () => {
    await app?.close()
    jest.restoreAllMocks()
    if (originalLoggingPath === undefined) {
      delete process.env.LOGGING_PATH
    } else {
      process.env.LOGGING_PATH = originalLoggingPath
    }
    await rm(tempRoot, { force: true, recursive: true })
  })


  it('returns 201 and collected for an object payload', async () => {
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: 'POST',
        url: '/api/error-collect',
        payload: { product: 'zsv', error: { message: 'render failed' } }
      })

    expect(response.statusCode).toBe(HttpStatus.CREATED)
    expect(response.body).toBe('collected')
  })

  it.each([
    ['array', []],
    ['null', null]
  ])('returns 400 for a %s payload', async (_label, payload) => {
    const response = await app.getHttpAdapter().getInstance().inject({
      method: 'POST',
      url: '/api/error-collect',
      payload
    })

    expect(response.statusCode).toBe(HttpStatus.BAD_REQUEST)
  })

  it('returns 413 for an oversized payload', async () => {
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: 'POST',
        url: '/api/error-collect',
        payload: { message: 'x'.repeat(ERROR_COLLECT_MAX_PAYLOAD_BYTES) }
      })

    expect(response.statusCode).toBe(HttpStatus.PAYLOAD_TOO_LARGE)
  })

  it('returns a path-safe 500 response when persistence fails', async () => {
    const blockingFile = join(tempRoot, 'blocked-path')
    await writeFile(blockingFile, 'blocked', 'utf8')
    process.env.LOGGING_PATH = join(blockingFile, 'logs')

    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: 'POST',
        url: '/api/error-collect',
        payload: { product: 'zsv' }
      })
    process.env.LOGGING_PATH = join(tempRoot, 'logs')

    expect(response.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR)
    expect(response.body).not.toContain(tempRoot)
    expect(response.body).not.toContain('ENOTDIR')
  })
})
