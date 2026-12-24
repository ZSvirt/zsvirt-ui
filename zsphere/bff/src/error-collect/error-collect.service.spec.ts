import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  BadRequestException,
  InternalServerErrorException,
  Logger,
  PayloadTooLargeException
} from '@nestjs/common'

import { ERROR_COLLECT_MAX_PAYLOAD_BYTES, ErrorCollectService } from './error-collect.service'

describe('ErrorCollectService', () => {
  const originalLoggingPath = process.env.LOGGING_PATH
  let tempRoot: string
  let service: ErrorCollectService

  beforeEach(async () => {
    tempRoot = await mkdtemp(join(tmpdir(), 'zsv-error-collect-'))
    process.env.LOGGING_PATH = join(tempRoot, 'nested', 'logs')
    service = new ErrorCollectService()
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
  })

  afterEach(async () => {
    jest.restoreAllMocks()
    if (originalLoggingPath === undefined) {
      delete process.env.LOGGING_PATH
    } else {
      process.env.LOGGING_PATH = originalLoggingPath
    }
    await rm(tempRoot, { force: true, recursive: true })
  })

  it('creates the log directory and appends independently parseable NDJSON records', async () => {
    await expect(
      service.collect({
        schemaVersion: 1,
        product: 'zsv',
        receivedAt: 'client-controlled',
        error: { message: 'first failure' }
      })
    ).resolves.toBe('collected')
    await expect(
      service.collect({
        schemaVersion: 1,
        product: 'zsv',
        error: { message: 'second failure' }
      })
    ).resolves.toBe('collected')

    const log = await readFile(
      join(process.env.LOGGING_PATH!, 'zstack-ui-error-collect.log'),
      'utf8'
    )
    const records = log
      .trim()
      .split('\n')
      .map(line => JSON.parse(line) as Record<string, unknown>)

    expect(records).toHaveLength(2)
    expect(records[0]).toMatchObject({
      schemaVersion: 1,
      product: 'zsv',
      error: { message: 'first failure' }
    })
    expect(records[0]?.receivedAt).not.toBe('client-controlled')
    expect(new Date(String(records[0]?.receivedAt)).toISOString()).toBe(records[0]?.receivedAt)
    expect(records[1]).toMatchObject({
      error: { message: 'second failure' }
    })
  })

  it('uses the cwd logs directory when LOGGING_PATH is not configured', async () => {
    delete process.env.LOGGING_PATH
    jest.spyOn(process, 'cwd').mockReturnValue(tempRoot)

    await service.collect({ product: 'zsv' })

    await expect(
      readFile(join(tempRoot, 'logs', 'zstack-ui-error-collect.log'), 'utf8')
    ).resolves.toContain('"product":"zsv"')
  })

  it.each([null, [], 'invalid', 42])('rejects non-object payload %p', async payload => {
    await expect(service.collect(payload)).rejects.toBeInstanceOf(BadRequestException)
  })

  it('rejects payloads larger than 256 KiB', async () => {
    await expect(
      service.collect({ message: 'x'.repeat(ERROR_COLLECT_MAX_PAYLOAD_BYTES) })
    ).rejects.toBeInstanceOf(PayloadTooLargeException)
  })

  it('maps filesystem failures to a path-safe internal error', async () => {
    const blockingFile = join(tempRoot, 'not-a-directory')
    await writeFile(blockingFile, 'blocked', 'utf8')
    process.env.LOGGING_PATH = join(blockingFile, 'logs')

    let caught: unknown
    try {
      await service.collect({ product: 'zsv' })
    } catch (error) {
      caught = error
    }

    expect(caught).toBeInstanceOf(InternalServerErrorException)
    expect(String((caught as Error).message)).not.toContain(tempRoot)
    expect(String((caught as Error).message)).not.toContain('ENOTDIR')
  })
})
