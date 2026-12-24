import { setTimeout as delay } from 'node:timers/promises'

import { of, throwError } from 'rxjs'

import { CheckTelemetryUpdateAction } from '@/api/zstack/CheckTelemetryUpdateAction'

import { ZsHttpService } from './zs-http-service.service'

jest.mock('node:timers/promises', () => ({ setTimeout: jest.fn() }))

const apiId = '07a5a1c2abe14d8fb8dd7300361ac7d0'
const accepted = {
  status: 202,
  data: {
    location: `http://management.internal:8080/zstack/v1/api-jobs/${apiId}`,
    apiTimeout: 5000
  }
}
const inventory = { version: '5.2.0', currentVersion: '5.1.0' }

const createRequest = () => {
  const httpService = { put: jest.fn(), get: jest.fn() }
  const webhookCallbackService = { set: jest.fn(), remove: jest.fn(), update: jest.fn() }
  const service = new ZsHttpService()
  const context = { req: { headers: { 'x-session-id': 'test-session' } } }
  Object.assign(service, {
    context,
    configService: {
      get: jest.fn((name: string) => ({
        ZS_MN_SERVER: 'http://configured-mn:8080',
        HOST: '127.0.0.1',
        PORT: '3100',
        API_INSPECTOR: 'false'
      })[name])
    },
    httpService,
    webhookCallbackService,
    logger: { debugJson: jest.fn(), errorJson: jest.fn(), error: jest.fn() }
  })
  const action = new CheckTelemetryUpdateAction()
  const recordStart = jest.fn().mockResolvedValue({ apiId })
  const recordSuccess = jest.fn().mockResolvedValue(undefined)
  const recordFailed = jest.fn().mockResolvedValue(undefined)
  Object.assign(action, {
    context,
    zsHttpService: service,
    webhookCallbackService,
    recordStart,
    recordSuccess,
    recordFailed
  })
  return { service, action, httpService, webhookCallbackService, recordStart, recordSuccess, recordFailed }
}

describe('telemetry asynchronous API completion', () => {
  let now: number

  beforeEach(() => {
    now = 1000
    jest.spyOn(Date, 'now').mockImplementation(() => now)
    ;(delay as jest.Mock).mockImplementation(async (ms: number) => { now += ms })
  })

  afterEach(() => {
    jest.restoreAllMocks()
    jest.clearAllMocks()
  })

  it('completes 202 -> 202 -> 200 without a webhook and records the actual inventory', async () => {
    const { action, httpService, webhookCallbackService, recordSuccess, recordFailed } = createRequest()
    httpService.put.mockReturnValue(of(accepted))
    httpService.get
      .mockReturnValueOnce(of({ status: 202, data: {} }))
      .mockReturnValueOnce(of({ status: 200, data: { inventory } }))

    await expect(action.call({}, { apiId })).resolves.toEqual({ inventory })

    const requestHeaders = httpService.put.mock.calls[0][2].headers
    expect(requestHeaders.Authorization).toBe('OAuth test-session')
    expect(requestHeaders['X-Web-Hook']).toBeUndefined()
    expect(webhookCallbackService.set).not.toHaveBeenCalled()
    expect(httpService.get).toHaveBeenCalledTimes(2)
    expect(httpService.get.mock.calls.map(([url]) => url)).toEqual([
      `http://configured-mn:8080/zstack/v1/api-jobs/${apiId}`,
      `http://configured-mn:8080/zstack/v1/api-jobs/${apiId}`
    ])
    expect(httpService.get.mock.calls[0][1].timeout).toBe(5000)
    expect(httpService.get.mock.calls[1][1].timeout).toBe(4000)
    expect(recordSuccess).toHaveBeenCalledWith({ inventory }, { apiId }, expect.objectContaining({ apiId }))
    expect(recordFailed).not.toHaveBeenCalled()
  })

  it('returns and records a synchronous 200 result without polling', async () => {
    const { action, httpService, recordSuccess } = createRequest()
    httpService.put.mockReturnValue(of({ status: 200, data: { inventory } }))

    await expect(action.call({}, { apiId })).resolves.toEqual({ inventory })
    expect(httpService.get).not.toHaveBeenCalled()
    expect(recordSuccess).toHaveBeenCalledTimes(1)
  })

  it('preserves 503 backend errors and ends the action as failed', async () => {
    const { action, httpService, recordSuccess, recordFailed, webhookCallbackService } = createRequest()
    httpService.put.mockReturnValue(of(accepted))
    httpService.get.mockReturnValue(of({
      status: 503,
      data: { error: { code: 'TELEMETRY.4001', description: 'Cloud is unreachable', details: 'TLS handshake failed' } }
    }))

    await expect(action.call({}, { apiId })).rejects.toMatchObject({
      message: 'Cloud is unreachable',
      extensions: { code: 'TELEMETRY.4001', details: 'TLS handshake failed' }
    })
    expect(recordFailed).toHaveBeenCalledTimes(1)
    expect(recordSuccess).not.toHaveBeenCalled()
    expect(webhookCallbackService.set).not.toHaveBeenCalled()
  })

  it('stops at the management node API deadline instead of waiting for a callback', async () => {
    const { action, httpService, recordFailed } = createRequest()
    httpService.put.mockReturnValue(of({ ...accepted, data: { ...accepted.data, apiTimeout: 1500 } }))
    httpService.get.mockReturnValue(of({ status: 202, data: {} }))

    await expect(action.call({}, { apiId })).rejects.toMatchObject({
      extensions: { code: 'API_POLLING_TIMEOUT' }
    })
    expect(httpService.get).toHaveBeenCalledTimes(2)
    expect(delay).toHaveBeenNthCalledWith(1, 1000)
    expect(delay).toHaveBeenNthCalledWith(2, 500)
    expect(recordFailed).toHaveBeenCalledTimes(1)
  })

  it.each([
    { apiTimeout: 5000 },
    { location: 'http://[invalid', apiTimeout: 5000 },
    { location: '/not-a-job', apiTimeout: 5000 },
    { location: '/zstack/v1/api-jobs/another-job', apiTimeout: 5000 },
    { location: accepted.data.location, apiTimeout: 0 },
    { location: accepted.data.location }
  ])('rejects invalid asynchronous response metadata: %o', async data => {
    const { action, httpService, recordFailed } = createRequest()
    httpService.put.mockReturnValue(of({ status: 202, data }))

    await expect(action.call({}, { apiId })).rejects.toMatchObject({
      extensions: { code: 'API_POLLING_RESPONSE_INVALID' }
    })
    expect(httpService.get).not.toHaveBeenCalled()
    expect(recordFailed).toHaveBeenCalledTimes(1)
  })

  it.each(['put', 'get'])('rejects transport failures during %s and records failure', async method => {
    const { action, httpService, recordFailed, webhookCallbackService } = createRequest()
    httpService.put.mockReturnValue(of(accepted))
    httpService[method].mockReturnValue(throwError(() => new Error('connection interrupted')))

    await expect(action.call({}, { apiId })).rejects.toThrow('connection interrupted')
    expect(recordFailed).toHaveBeenCalledTimes(1)
    expect(webhookCallbackService.set).not.toHaveBeenCalled()
  })

  it('does not write action records when the caller disables recording', async () => {
    const { action, httpService, recordStart, recordSuccess, recordFailed } = createRequest()
    httpService.put.mockReturnValue(of({ status: 200, data: { inventory } }))

    await expect(action.call({}, { apiId }, false)).resolves.toEqual({ inventory })
    expect(recordStart).not.toHaveBeenCalled()
    expect(recordSuccess).not.toHaveBeenCalled()
    expect(recordFailed).not.toHaveBeenCalled()
  })

  it('keeps webhook completion for existing PUT callers that do not select polling', async () => {
    const { service, httpService } = createRequest()
    httpService.put.mockReturnValue(of(accepted))

    await expect(service.put('/other-action', {}, { apiId })).resolves.toEqual(accepted)
    expect(httpService.put.mock.calls[0][2].headers['X-Web-Hook']).toBe('http://127.0.0.1:3100/webhook')
    expect(httpService.get).not.toHaveBeenCalled()
  })
})
