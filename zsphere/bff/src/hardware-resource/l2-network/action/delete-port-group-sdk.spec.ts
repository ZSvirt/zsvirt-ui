import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'
import { promisify } from 'node:util'

import { HttpService } from '@nestjs/axios'
import { ConfigService } from '@nestjs/config'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import { getModelToken } from '@nestjs/sequelize'
import { Test } from '@nestjs/testing'
import { of } from 'rxjs'

import { WebhookCallbackService } from '@/api/zstack/base/webhook-callback.service'
import { WebhookController } from '@/api/zstack/base/webhook.controller'
import { DeletePortGroupAction } from '@/api/zstack/DeletePortGroupAction'
import { PubSubService } from '@/common/pub-sub/pub-sub.service'
import { ZsHttpService } from '@/common/trans/zs-http-service/zs-http-service.service'
import type { ZsActionApi } from '@/model/zs-action-api.model'
import { ZsSession } from '@/model/zs-session.model'

interface TransportFixture {
  action: DeletePortGroupAction
  send: jest.Mock
  logger: { debugJson: jest.Mock; errorJson: jest.Mock; error: jest.Mock }
  apiInspector: jest.Mock<void, [{ payload: { method: string; type: string } }]>
}

function setup(managementUrl?: string, callbacks = new WebhookCallbackService()): TransportFixture {
  const context = {
    req: {
      headers: {
        'x-session-id': 'request-session',
        'x-forwarded-for': '192.0.2.1, 192.0.2.2',
        'x-real-ip': '192.0.2.2',
        trace_id: 'recovery-trace'
      }
    }
  }
  const http = new HttpService()
  const send = managementUrl
    ? jest.fn(http.delete.bind(http))
    : jest.fn().mockReturnValue(of({ status: 200, data: {} }))
  const configService = {
    get: (key: 'ZS_MN_SERVER' | 'HOST' | 'PORT' | 'API_INSPECTOR') =>
      ({
        ZS_MN_SERVER: managementUrl,
        HOST: '127.0.0.1',
        PORT: '3100',
        API_INSPECTOR: 'true'
      })[key]
  }
  const logger = { debugJson: jest.fn(), errorJson: jest.fn(), error: jest.fn() }
  const apiInspector = jest.fn()
  const action = new DeletePortGroupAction()
  Object.assign(action, {
    context,
    webhookCallbackService: callbacks,
    zsHttpService: Object.assign(new ZsHttpService(), {
      context,
      configService,
      httpService: { delete: send, get: http.get.bind(http) },
      webhookCallbackService: callbacks,
      pubSubService: { apiInspector },
      logger
    })
  })
  return { action, send, logger, apiInspector }
}

it('keeps the request session as the authority for a normal port-group deletion', async () => {
  const { action, send } = setup()
  await action.call({ uuid: 'ordinary-port-group' }, { sessionId: 'other-session' }, false)
  expect(send).toHaveBeenCalledWith(
    expect.stringContaining('/l3-networks/port-group/ordinary-port-group'),
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'OAuth request-session' })
    })
  )
})

async function withManagementNode(
  serve: (callbacks: WebhookCallbackService) => RequestListener,
  run: (action: DeletePortGroupAction, transport: TransportFixture) => Promise<void>
) {
  const callbacks = new WebhookCallbackService()
  const server = createServer(serve(callbacks))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const { port } = server.address() as AddressInfo
    const transport = setup(`http://127.0.0.1:${port}`, callbacks)
    await run(transport.action, transport)
  } finally {
    const closed = promisify(server.close.bind(server))()
    server.closeAllConnections()
    await closed
  }
}

type Probe = (signal: AbortSignal) => Promise<'present' | 'absent' | 'unavailable'>

const originalJob = 'a'.repeat(32)
const targetPath = '/zstack/v1/l3-networks/port-group/zns-port-group'
const compensate = (action: DeletePortGroupAction, probe: Probe) =>
  action.compensate(
    { uuid: 'zns-port-group' },
    { apiId: originalJob, actionId: 'compensation-action', sessionId: 'recovery-session' },
    probe
  )

type AuditRows = Map<string, { status: string; resp?: unknown; lastOpDate?: Date }>

const audit = (action: DeletePortGroupAction) => {
  const rows: AuditRows = new Map()
  const model = {
    update: async (
      values: Partial<ZsActionApi>,
      { where, limit }: { where: Partial<ZsActionApi>; limit: number }
    ) => {
      const row = rows.get(where.apiId)
      if (
        limit !== 1 ||
        where.actionId !== 'compensation-action' ||
        where.taskId !== '' ||
        where.name !== 'DeletePortGroupAction' ||
        !row ||
        row.status !== where.status
      ) {
        return [0]
      }
      Object.assign(row, values)
      return [1]
    }
  }
  const recordStart = jest
    .spyOn(action, 'recordStart')
    .mockImplementation(async (_params, info, name) => {
      rows.set(info.apiId, { status: 'Running' })
      return {
        apiId: info.apiId,
        actionId: info.actionId,
        taskId: info.taskId || '',
        name,
        constructor: model
      } as unknown as ZsActionApi
    })
  return { rows, recordStart }
}

it('retries after a disconnected dispatch with an unseen job and exact inventory still present', async () => {
  const requests: {
    job: string | undefined
    url?: string
    session?: string
    webhook?: string
    ip?: string
  }[] = []
  const inspectedJobs: { url?: string; session?: string }[] = []
  let firstStatusAtReplay: string | undefined
  let rows: AuditRows
  await withManagementNode(
    () => (req, res) => {
      if (req.method === 'GET') {
        inspectedJobs.push({ url: req.url, session: req.headers.authorization })
        res
          .writeHead(404, { 'content-type': 'application/json' })
          .end('{"diagnostic":"OAuth recovery-session"}')
        return
      }
      requests.push({
        job: req.headers['x-job-uuid'] as string,
        url: req.url,
        session: req.headers.authorization,
        webhook: req.headers['x-web-hook'] as string,
        ip: req.headers['x-request-ip'] as string
      })
      if (requests.length === 1) {
        req.socket.destroy()
        return
      }
      firstStatusAtReplay = rows.get(originalJob)?.status
      res.writeHead(200, { 'content-type': 'application/json' }).end('{}')
    },
    async (action, { logger, apiInspector }) => {
      rows = audit(action).rows
      await expect(compensate(action, async () => 'present')).resolves.toEqual({})
      expect(requests).toHaveLength(2)
      expect(requests.map(({ job, ...headers }) => headers)).toEqual(
        Array(2).fill({
          url: targetPath,
          session: 'OAuth recovery-session',
          webhook: 'http://127.0.0.1:3100/webhook',
          ip: '192.0.2.1'
        })
      )
      expect(requests[0].job).toBe(originalJob)
      expect(requests[1].job).not.toBe(originalJob)
      expect(inspectedJobs).toEqual(
        Array(2).fill({
          url: `/zstack/v1/api-jobs/${originalJob}`,
          session: 'OAuth recovery-session'
        })
      )
      expect(firstStatusAtReplay).toBe('Unknown')
      expect([...rows.values()].map(row => row.status)).toEqual(['Unknown', 'Success'])
      expect(
        apiInspector.mock.calls.map(([event]) => [event.payload.method, event.payload.type])
      ).toEqual([
        ['DELETE', 'Request'],
        ['GET', 'Request'],
        ['GET', 'Response'],
        ['GET', 'Request'],
        ['GET', 'Response'],
        ['DELETE', 'Request'],
        ['DELETE', 'Response']
      ])
      expect(logger.errorJson).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'DELETE',
          traceId: 'recovery-trace',
          mainJobId: 'compensation-action',
          apiId: originalJob,
          error: { code: 'ECONNRESET', status: undefined }
        })
      )
      expect(
        JSON.stringify([logger.debugJson.mock.calls, logger.errorJson.mock.calls])
      ).not.toContain('recovery-session')
      expect(JSON.stringify(apiInspector.mock.calls.map(([event]) => event.payload))).not.toContain(
        'recovery-session'
      )
      for (const { job } of requests) {
        expect(action.webhookCallbackService.get(job)).toBeUndefined()
      }
    }
  )
})

it('records success, not failure, when the only DELETE loses its response but exact absence is confirmed', async () => {
  const deletes: string[] = []
  await withManagementNode(
    () => (req, res) => {
      if (req.method === 'DELETE') {
        deletes.push(req.headers['x-job-uuid'] as string)
        req.socket.destroy()
      } else {
        res.writeHead(404).end()
      }
    },
    async action => {
      const { rows } = audit(action)
      await expect(compensate(action, async () => 'absent')).resolves.toEqual({})
      expect(deletes).toEqual([originalJob])
      expect([...rows.values()].map(row => row.status)).toEqual(['Success'])
      expect(action.webhookCallbackService.get(originalJob)).toBeUndefined()
    }
  )
})

it('retries a terminal failed webhook using a new job but never retries a denied callback', async () => {
  for (const code of ['SYS.1000', 'SYS.1006']) {
    const jobs: string[] = []
    await withManagementNode(
      callbacks => (req, res) => {
        const job = req.headers['x-job-uuid'] as string
        jobs.push(job)
        if (jobs.length === 1) {
          callbacks.fail(job, { error: { code } })
          res.writeHead(202, { 'content-type': 'application/json' }).end('{"apiTimeout":3000}')
        } else {
          res.writeHead(200, { 'content-type': 'application/json' }).end('{}')
        }
      },
      async action => {
        const { rows } = audit(action)
        const probe = jest.fn(async () => 'present' as const)
        if (code === 'SYS.1006') {
          await expect(compensate(action, probe)).rejects.toMatchObject({ extensions: { code } })
          expect(jobs).toEqual([originalJob])
          expect(probe).not.toHaveBeenCalled()
        } else {
          await expect(compensate(action, probe)).resolves.toEqual({})
          expect(jobs).toHaveLength(2)
          expect(jobs[1]).not.toBe(originalJob)
          expect(rows.get(jobs[1])?.status).toBe('Success')
        }
        expect(rows.get(originalJob)?.status).toBe('Failed')
        expect(rows.get(originalJob)?.resp).toMatchObject({ error: { code } })
        expect(action.webhookCallbackService.get(originalJob)).toBeUndefined()
      }
    )
  }
})

it('does not replay a lost DELETE once the original job is observed pending', async () => {
  const deletes: string[] = []
  let pendingJobReads = 0
  await withManagementNode(
    callbacks => (req, res) => {
      if (req.method === 'DELETE') {
        deletes.push(req.headers['x-job-uuid'] as string)
        req.socket.destroy()
      } else {
        pendingJobReads++
        if (pendingJobReads === 2) {
          callbacks.success(originalJob, {})
        }
        res.writeHead(202, { 'content-type': 'application/json' }).end('{}')
      }
    },
    async action => {
      const { rows } = audit(action)
      await expect(compensate(action, async () => 'present')).resolves.toEqual({})
      expect(deletes).toEqual([originalJob])
      expect(pendingJobReads).toBe(2)
      expect([...rows.values()].map(row => row.status)).toEqual(['Success'])
      expect(action.webhookCallbackService.get(originalJob)).toBeUndefined()
    }
  )
})

it.each([
  ['SYS.1006', 'SYS.1006'],
  ['invalid inventory response', undefined]
])('finalizes an ambiguous DELETE when inventory cannot be read: %s', async (message, code) => {
  let deletes = 0
  await withManagementNode(
    () => (req, res) => {
      if (req.method === 'DELETE') {
        deletes++
        req.socket.destroy()
      } else {
        res.writeHead(404).end()
      }
    },
    async action => {
      const { rows } = audit(action)
      const result = compensate(action, async () => {
        throw new Error(`${message}: OAuth recovery-session`)
      })
      await expect(result).rejects.toMatchObject({
        extensions: { code: 'ZNS_PORT_GROUP_DELETE_OUTCOME_UNKNOWN' }
      })
      if (code) {
        await expect(result).rejects.toMatchObject({ extensions: { observationCode: code } })
      }
      expect(deletes).toBe(1)
      expect([...rows.values()][0]).toMatchObject({
        status: 'Unknown',
        resp: { observationCode: code }
      })
      expect(rows.size).toBe(1)
      expect(JSON.stringify([...rows.values()])).not.toContain('recovery-session')
      await expect(result).rejects.not.toThrow('recovery-session')
      expect(action.webhookCallbackService.get(originalJob)).toBeUndefined()
    }
  )
})

it('finalizes a timed-out accepted DELETE without replaying it', async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout'] })
  const deletes: string[] = []
  try {
    await withManagementNode(
      () => (req, res) => {
        deletes.push(req.headers['x-job-uuid'] as string)
        res.writeHead(202, { 'content-type': 'application/json' }).end('{"apiTimeout":1}')
      },
      async action => {
        const { rows } = audit(action)
        await expect(
          compensate(action, async () => {
            jest.advanceTimersByTime(30_001)
            return 'present'
          })
        ).rejects.toMatchObject({ extensions: { code: 'ZNS_PORT_GROUP_DELETE_OUTCOME_UNKNOWN' } })
        expect(deletes).toEqual([originalJob])
        expect([...rows.values()].map(row => row.status)).toEqual(['Unknown'])
        expect(action.webhookCallbackService.get(originalJob)).toBeUndefined()
      }
    )
  } finally {
    jest.useRealTimers()
  }
})

it('finalizes a started row even if audit preparation consumes the dispatch deadline', async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout'] })
  const request = jest.fn()
  try {
    await withManagementNode(
      () => request,
      async action => {
        const { rows, recordStart } = audit(action)
        const start = recordStart.getMockImplementation()!
        recordStart.mockImplementation(async (...args) => {
          const row = await start(...args)
          jest.advanceTimersByTime(30_001)
          return row
        })
        await expect(compensate(action, async () => 'present')).rejects.toMatchObject({
          extensions: { code: 'ZNS_PORT_GROUP_DELETE_OUTCOME_UNKNOWN' }
        })
        expect(request).not.toHaveBeenCalled()
        expect([...rows.values()].map(row => row.status)).toEqual(['Unknown'])
        expect(action.webhookCallbackService.get(originalJob)).toBeUndefined()
      }
    )
  } finally {
    jest.useRealTimers()
  }
})

it('records a positive DELETE rejection as failed without observing or retrying it', async () => {
  const requests: (string | undefined)[] = []
  await withManagementNode(
    () => (req, res) => {
      requests.push(req.method)
      res
        .writeHead(403, { 'content-type': 'application/json' })
        .end('{"error":{"code":"SYS.1006"}}')
    },
    async action => {
      const { rows } = audit(action)
      const probe = jest.fn(async () => 'present' as const)
      await expect(compensate(action, probe)).rejects.toMatchObject({
        extensions: { code: 'SYS.1006' }
      })
      expect(requests).toEqual(['DELETE'])
      expect(probe).not.toHaveBeenCalled()
      expect(rows.get(originalJob)).toMatchObject({
        status: 'Failed',
        resp: { status: 403, error: { code: 'SYS.1006' } }
      })
      expect(action.webhookCallbackService.get(originalJob)).toBeUndefined()
    }
  )
})

it('does not follow a redirect from a compensation DELETE', async () => {
  const paths: (string | undefined)[] = []
  await withManagementNode(
    () => (req, res) => {
      paths.push(req.url)
      if (req.url === targetPath) {
        res.writeHead(307, { location: '/redirected-delete' }).end()
      } else {
        res.writeHead(204).end()
      }
    },
    async action => {
      const { rows } = audit(action)
      await expect(compensate(action, async () => 'present')).rejects.toMatchObject({
        extensions: { code: 'ZNS_PORT_GROUP_DELETE_OUTCOME_UNKNOWN' }
      })
      expect(paths).toEqual([targetPath])
      expect(rows.get(originalJob)?.status).toBe('Unknown')
    }
  )
})

it('cancels a status-preserving DELETE without reporting a failed or completed operation', async () => {
  const abort = new AbortController()
  await withManagementNode(
    () => (_req, res) => {
      abort.abort()
      res.writeHead(204).end()
    },
    async action => {
      await expect(
        action.zsHttpService.requestWithStatus('DELETE', targetPath, { signal: abort.signal })
      ).resolves.toBeUndefined()
    }
  )
})

it('still rejects a management-node 403 from an ordinary DELETE', async () => {
  await withManagementNode(
    () => (_req, res) => {
      res
        .writeHead(403, { 'content-type': 'application/json' })
        .end('{"error":{"code":"SYS.1006"}}')
    },
    async action => {
      await expect(action.zsHttpService.delete(targetPath)).rejects.toThrow('SYS.1006')
    }
  )
})

it.each(['zns-success', 'zns-failure', 'ordinary-success'] as const)(
  'preserves the business webhook result and scopes diagnostic redaction: %s',
  async scenario => {
    const ordinary = scenario === 'ordinary-success'
    const failed = scenario === 'zns-failure'
    const inventory = { uuid: 'receipt-inventory-uuid' }
    const callbackBody = failed
      ? { error: { code: 'SYS.1006', details: 'receipt-private-details' } }
      : { inventory }
    const debugJson = jest.fn()
    const apiInspector = jest.fn()
    const callbacks = new WebhookCallbackService()
    const module = await Test.createTestingModule({
      controllers: [WebhookController],
      providers: [
        { provide: WebhookCallbackService, useValue: callbacks },
        { provide: ConfigService, useValue: new ConfigService({ API_INSPECTOR: 'true' }) },
        { provide: PubSubService, useValue: { apiInspector } },
        { provide: getModelToken(ZsSession), useValue: {} },
        { provide: 'LoggerServiceWebhookController', useValue: { debugJson } }
      ]
    }).compile()
    const app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter())
    try {
      await app.listen(0, '127.0.0.1')
      const webhookUrl = `${await app.getUrl()}/webhook`
      let webhookStatus: number | undefined
      let deletes = 0
      await withManagementNode(
        () => (req, res) => {
          deletes++
          const job = req.headers['x-job-uuid']
          if (typeof job !== 'string') {
            res.writeHead(500).end()
            return
          }
          // Deliver through the real Nest endpoint before returning the management-node receipt.
          void fetch(webhookUrl, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-job-uuid': job,
              'x-job-success': String(!failed)
            },
            body: JSON.stringify(callbackBody),
            signal: AbortSignal.timeout(3000)
          }).then(
            response => {
              webhookStatus = response.status
              res
                .writeHead(202, { 'content-type': 'application/json' })
                .end('{"apiTimeout":3000,"location":"/api-jobs/example"}')
            },
            () => res.writeHead(500).end()
          )
        },
        async action => {
          if (ordinary) {
            await expect(
              action.call({ uuid: 'ordinary-port-group' }, { apiId: originalJob }, false)
            ).resolves.toEqual(callbackBody)
          } else {
            const { rows } = audit(action)
            const result = compensate(action, async () => 'present')
            if (failed) {
              await expect(result).rejects.toMatchObject({ extensions: { code: 'SYS.1006' } })
              expect(rows.get(originalJob)?.status).toBe('Failed')
            } else {
              await expect(result).resolves.toEqual(callbackBody)
              expect(rows.get(originalJob)?.status).toBe('Success')
            }
          }
        }
      )
      expect(webhookStatus).toBe(201)
      expect(deletes).toBe(1)
      expect(apiInspector).toHaveBeenCalledTimes(1)
      const event = apiInspector.mock.calls[0][0]
      expect(event).toMatchObject({
        sessionId: ordinary ? 'request-session' : 'recovery-session',
        payload: { apiId: originalJob, method: 'DELETE', type: 'Response' }
      })
      expect(debugJson).toHaveBeenCalledTimes(1)
      const log = debugJson.mock.calls[0][0]
      expect(log).toMatchObject({ actionId: originalJob, success: String(!failed) })
      if (ordinary) {
        expect(event.payload.response).toBe(JSON.stringify(callbackBody))
        expect(log.body).toBe(JSON.stringify(callbackBody, null, 2))
      } else {
        expect(event.payload).not.toHaveProperty('response')
        expect(log).not.toHaveProperty('body')
      }
      expect(callbacks.get(originalJob)).toBeUndefined()
    } finally {
      callbacks.remove(originalJob)
      await app.close()
    }
  }
)
