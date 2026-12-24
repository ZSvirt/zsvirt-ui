import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import { HttpModule } from '@nestjs/axios'
import { ConfigService } from '@nestjs/config'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import { getModelToken } from '@nestjs/sequelize'
import { Test } from '@nestjs/testing'
import { Sequelize } from 'sequelize-typescript'

jest.mock('@/api/zstack/QueryHostAction', () => ({ QueryHostAction: class QueryHostAction {} }))
jest.mock('@/utils', () => ({
  execCommand: jest.fn(async () => ({ stdout: 'false', stderr: '' }))
}))

import { QueryHostAction } from '@/api/zstack/QueryHostAction'
import { GlobalIdentityEnum } from '@/global/global.model'
import { ZsKv } from '@/model/zs-kv.model'

import { BackendAdminSessionGuard } from './backend-admin-session.guard'
import { CubeConfigController } from './cube-config.controller'
import { CubeConfigService } from './cube-config.service'
import { CubeService } from './cube.service'

const ADMIN_SESSION = 'a'.repeat(32)
const USER_SESSION = 'b'.repeat(32)
const EXPIRED_SESSION = 'c'.repeat(32)
const RENEWAL_JOB_PATH = `/zstack/v1/api-jobs/${'d'.repeat(32)}`

describe('Cube configuration HTTP boundary', () => {
  let app: NestFastifyApplication
  let database: Sequelize
  let backend: Server
  let failure: 'none' | 'unavailable' | 'mismatched-identity' | 'malformed-validation'
  let renewalMode: 'synchronous' | 'asynchronous' | 'invalid-location'
  let renewalPolls: number

  beforeAll(async () => {
    backend = createServer((request, response) => {
      response.setHeader('Content-Type', 'application/json')
      if (failure === 'unavailable') {
        response.writeHead(503).end(JSON.stringify({ error: 'backend unavailable' }))
        return
      }
      const sessionId = request.headers.authorization?.replace(/^OAuth /, '')
      if (request.url?.endsWith('/valid')) {
        response.end(
          JSON.stringify(
            failure === 'malformed-validation'
              ? { valid: 'true' }
              : {
                  valid: sessionId === ADMIN_SESSION || sessionId === USER_SESSION
                }
          )
        )
        return
      }
      const isRenewal = request.method === 'PUT' && request.url?.endsWith('/renew')
      const isRenewalJob = request.method === 'GET' && request.url === RENEWAL_JOB_PATH
      if (isRenewal && renewalMode !== 'synchronous') {
        const path = renewalMode === 'asynchronous' ? RENEWAL_JOB_PATH : '/zstack/v1/accounts'
        response.writeHead(202).end(
          JSON.stringify({ location: `https://advertised-manager.invalid${path}` })
        )
        return
      }
      if (isRenewalJob && ++renewalPolls === 1) {
        response.writeHead(202).end()
        return
      }
      if (isRenewal || isRenewalJob) {
        response.end(
          JSON.stringify({
            inventory: {
              uuid: failure === 'mismatched-identity' ? EXPIRED_SESSION : sessionId,
              accountUuid:
                sessionId === ADMIN_SESSION ? GlobalIdentityEnum.ADMIN_UUID : 'normal-account'
            }
          })
        )
        return
      }
      response.writeHead(404).end('{}')
    })
    await new Promise<void>(resolve => backend.listen(0, '127.0.0.1', resolve))
    const port = (backend.address() as AddressInfo).port

    database = new Sequelize({
      dialect: 'sqlite',
      storage: ':memory:',
      logging: false,
      define: { timestamps: false },
      models: [ZsKv]
    })
    // Match the deployed zs_kv unique-key contract without depending on a management node.
    await database.query(
      'CREATE TABLE zs_kv (id INTEGER PRIMARY KEY AUTOINCREMENT, key VARCHAR(255) NOT NULL UNIQUE, value TEXT)'
    )
    const module = await Test.createTestingModule({
      imports: [HttpModule],
      controllers: [CubeConfigController],
      providers: [
        CubeConfigService,
        CubeService,
        BackendAdminSessionGuard,
        { provide: getModelToken(ZsKv), useValue: ZsKv },
        { provide: QueryHostAction, useValue: {} },
        {
          provide: ConfigService,
          useValue: new ConfigService({ ZS_MN_SERVER: `http://127.0.0.1:${port}` })
        }
      ]
    }).compile()
    app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false
    })
    await app.init()
    await app.getHttpAdapter().getInstance().ready()
  })

  beforeEach(async () => {
    failure = 'none'
    renewalMode = 'synchronous'
    renewalPolls = 0
    await ZsKv.destroy({ where: {} })
  })

  afterAll(async () => {
    await app?.close()
    await database?.close()
    if (backend) {
      await new Promise<void>((resolve, reject) => {
        backend.close(error => {
          if (error) {
            reject(error)
            return
          }
          resolve()
        })
      })
    }
  })

  const post = (payload: unknown, sessionId = ADMIN_SESSION) =>
    app.inject({
      method: 'POST',
      url: '/api/cube/config',
      headers: { 'x-session-id': sessionId },
      payload: payload as object
    })

  it('supports a backend-only admin session, persists the override, and restores automatic detection', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/cube/config' })).json()).toEqual({
      success: true,
      data: {
        configured: { forceCube: false },
        effective: { isCube: false, source: 'auto-detection' }
      }
    })
    const enabled = await post({ forceCube: true })
    expect(enabled.statusCode).toBe(200)
    expect(enabled.json()).toEqual({
      success: true,
      data: {
        configured: { forceCube: true },
        effective: { isCube: true, source: 'database-override' }
      }
    })
    const anotherWorker = new CubeConfigService()
    Object.assign(anotherWorker, { zsKv: ZsKv })
    await expect(anotherWorker.getForceCube()).resolves.toBe(true)

    const disabled = await post({ forceCube: false })
    expect(disabled.statusCode).toBe(200)
    expect(disabled.json().data.effective).toEqual({ isCube: false, source: 'auto-detection' })
    expect(await ZsKv.count()).toBe(1)
    await expect(anotherWorker.getForceCube()).resolves.toBe(false)
  })

  it.each([
    [ADMIN_SESSION, 200, 1],
    [USER_SESSION, 403, 0]
  ])(
    'uses the authoritative inventory after an asynchronous renewal returns %s (%i)',
    async (sessionId, status, rowCount) => {
      renewalMode = 'asynchronous'
      const response = await post({ forceCube: true }, sessionId)
      expect(response.statusCode).toBe(status)
      expect(renewalPolls).toBe(2)
      expect(await ZsKv.count()).toBe(rowCount)
    }
  )

  it('rejects an asynchronous receipt with an invalid job path', async () => {
    renewalMode = 'invalid-location'
    const response = await post({ forceCube: true })
    expect(response.statusCode).toBe(503)
    expect(response.body).not.toContain(ADMIN_SESSION)
    expect(renewalPolls).toBe(0)
    expect(await ZsKv.count()).toBe(0)
  })

  it.each(['', 'invalid-session', EXPIRED_SESSION])(
    'rejects missing, malformed, or expired authorization (%s)',
    async sessionId => {
      const response = await post({ forceCube: true }, sessionId)
      expect(response.statusCode).toBe(401)
      expect(await ZsKv.count()).toBe(0)
    }
  )

  it('rejects a valid non-admin identity without changing configuration', async () => {
    const response = await post({ forceCube: true }, USER_SESSION)
    expect(response.statusCode).toBe(403)
    expect(response.json().message).toBe('Only the default admin can update Cube configuration')
    expect(await ZsKv.count()).toBe(0)
  })

  it.each([
    {},
    [],
    { forceCube: 'true' },
    { forceCube: 1 },
    { forceCube: null },
    { forceCube: true, storageType: 'zstone' },
    { forceCube: true, accountUuid: GlobalIdentityEnum.ADMIN_UUID }
  ])('rejects invalid or unsupported configuration bodies (%j)', async payload => {
    const response = await post(payload)
    expect(response.statusCode).toBe(400)
    expect(await ZsKv.count()).toBe(0)
  })

  it.each(['unavailable', 'mismatched-identity', 'malformed-validation'] as const)(
    'fails closed on backend %s without exposing the session',
    async state => {
      failure = state
      const response = await post({ forceCube: true })
      expect(response.statusCode).toBe(503)
      expect(response.body).not.toContain(ADMIN_SESSION)
      expect(await ZsKv.count()).toBe(0)
    }
  )

  it('reports corrupt persisted configuration instead of silently selecting ZSphere', async () => {
    await ZsKv.create({ key: 'cube.force.enabled', value: 'not-a-boolean' })
    const response = await app.inject({ method: 'GET', url: '/api/cube/config' })
    expect(response.statusCode).toBe(500)
  })

  it('does not acknowledge a failed database write', async () => {
    const write = jest
      .spyOn(ZsKv, 'upsert')
      .mockRejectedValueOnce(new Error('database unavailable'))
    try {
      const response = await post({ forceCube: true })
      expect(response.statusCode).toBe(500)
      expect(await ZsKv.count()).toBe(0)
    } finally {
      write.mockRestore()
    }
  })
})
