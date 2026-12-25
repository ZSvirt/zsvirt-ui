import { LongJobState } from '@/common/enum'
import { ActionTaskState } from '@/common/model/action.model'
import { CronService } from '@/cron/cron.service'

import LongJobExtend from './long-job-extend'

interface JobRecord {
  longJobUuid: string
  clientJobUuid: string
  progress: number
  state: string
}

describe('image long job registration', () => {
  const originalInstanceId = process.env.INSTANCE_ID

  beforeEach(() => {
    jest.useFakeTimers()
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
  })

  afterEach(() => {
    if (originalInstanceId === undefined) delete process.env.INSTANCE_ID
    else process.env.INSTANCE_ID = originalInstanceId
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  const createService = () => {
    const rows: JobRecord[] = []
    const create = jest.fn(async (row: JobRecord) => {
      rows.push(row)
    })
    const service = new LongJobExtend()
    const recordActionService = {
      recordActionStart: jest.fn(),
      recordTaskStart: jest.fn(),
      recordActionFailed: jest.fn(),
      recordTaskFailed: jest.fn(),
      recordApiFailed: jest.fn(),
      recordActionSuccess: jest.fn(),
      recordTaskSuccess: jest.fn(),
      recordApiSuccess: jest.fn()
    }
    const pubSubService = { response: jest.fn() }
    Object.assign(service, {
      _context: { req: { headers: { 'x-session-id': 'session-1' } } },
      _zsSession: { findOne: jest.fn().mockResolvedValue({ userId: 'user-1' }) },
      zsLongJob: { create },
      submitLongJobAction: {
        call: jest.fn().mockResolvedValue({ inventory: { apiId: 'api-1', uuid: 'long-job-1' } })
      },
      queryLongJobAction: {
        call: jest.fn().mockResolvedValue({
          inventories: [{ uuid: 'long-job-1', state: 'Succeeded', jobResult: '{"success":true}' }]
        })
      },
      recordActionService,
      pubSubService
    })
    return { service, rows, create, recordActionService, pubSubService }
  }

  it.each([LongJobState.Succeeded, LongJobState.Failed])(
    'keeps a URL download running after 30 minutes and synchronizes %s from the management node',
    async state => {
      process.env.INSTANCE_ID = '0'
      const { service, rows, recordActionService, pubSubService } = createService()
      const accepted = jest.fn()
      const result = service
        .customCall(
          'addImage',
          'APIAddImageMsg',
          '{}',
          'action-1',
          'http://images/test.qcow2',
          'Image'
        )
        .then(accepted, accepted)
      await jest.advanceTimersByTimeAsync(0)
      expect(accepted).toHaveBeenCalledWith({ actionId: 'action-1' })
      await result
      expect(rows).toMatchObject([
        { longJobUuid: 'long-job-1', clientJobUuid: 'action-1', state: 'RUNNING', progress: 0 }
      ])

      const query = jest.fn().mockResolvedValue({
        inventories: [{ apiId: 'api-1', state: LongJobState.Running }]
      })
      const cron = new CronService()
      const transaction = {}
      Object.assign(cron, {
        sequelize: { transaction: (run: (tx: object) => Promise<unknown>) => run(transaction) },
        schedulerRegistry: { getCronJob: () => ({ stop: jest.fn(), start: jest.fn() }) },
        zsLongJob: {
          findAll: async () => rows.filter(row => row.state === 'RUNNING'),
          update: async (fields: Partial<JobRecord>) => {
            Object.assign(rows[0], fields)
            return [1]
          }
        },
        zsAction: { findOne: async () => ({ status: 'Running' }) },
        zsActionApi: { update: async () => [1] },
        zsSession: { findAll: async () => [{ sessionId: 'session-1' }], findOne: async () => null },
        queryLongJobAction: { call: query },
        getTaskProgressAction: {
          call: async () => ({
            inventories: [{ content: 'main-progress', currentStep: 73, totalStep: 100 }]
          })
        },
        recordActionService,
        pubSubService,
        logger: { debugJson: jest.fn(), error: jest.fn() }
      })
      jest.spyOn(cron, 'activeNode').mockResolvedValue(true)

      await jest.advanceTimersByTimeAsync(31 * 60 * 1000)
      await cron.refreshLongJob()
      expect(service.queryLongJobAction.call).not.toHaveBeenCalled()
      expect(query).toHaveBeenCalledWith(
        { conditions: [{ key: 'uuid', value: 'long-job-1' }] },
        { sessionId: 'session-1' }
      )
      expect(rows[0]).toMatchObject({ state: 'RUNNING', progress: 73 })
      expect(recordActionService.recordTaskFailed).not.toHaveBeenCalled()
      expect(pubSubService.response).not.toHaveBeenCalled()

      const succeeded = state === LongJobState.Succeeded
      const jobResult = succeeded
        ? '{"success":true}'
        : '{"success":false,"error":"Download failed"}'
      query.mockResolvedValueOnce({ inventories: [{ apiId: 'api-1', state, jobResult }] })
      await cron.refreshLongJob()
      expect(rows[0]).toMatchObject({
        state: succeeded ? 'SUCCESS' : 'FAILED',
        progress: succeeded ? 100 : 0
      })
      const recordTask = succeeded
        ? recordActionService.recordTaskSuccess
        : recordActionService.recordTaskFailed
      expect(recordTask).toHaveBeenCalledWith('action-1', transaction)
      expect(pubSubService.response).toHaveBeenCalledWith(
        expect.objectContaining({
          actionId: 'action-1',
          sessionId: 'session-1',
          state: succeeded ? ActionTaskState.success : ActionTaskState.fail,
          ...(succeeded ? {} : { error: jobResult })
        })
      )
    }
  )

  it('does not acknowledge the URL job until it has been persisted', async () => {
    const { service, rows, create } = createService()
    let persist!: () => void
    const promise = new Promise<void>(resolve => {
      persist = resolve
    })
    create.mockImplementationOnce(async row => {
      await promise
      rows.push(row)
    })
    const accepted = jest.fn()
    const result = service
      .customCall(
        'addImage',
        'APIAddImageMsg',
        '{}',
        'action-1',
        'http://images/test.qcow2',
        'Image'
      )
      .then(accepted, accepted)
    try {
      await jest.advanceTimersByTimeAsync(0)
      expect(accepted).not.toHaveBeenCalled()
    } finally {
      persist()
      await jest.advanceTimersByTimeAsync(5000)
      await result
    }
    expect(accepted).toHaveBeenCalledWith({ actionId: 'action-1' })
    expect(rows[0].clientJobUuid).toBe('action-1')
  })

  it('propagates a URL job persistence failure instead of leaving an untracked operation running', async () => {
    const { service, create } = createService()
    const error = new Error('Unable to persist long job')
    create.mockRejectedValueOnce(error)
    await expect(
      service.customCall(
        'addImage',
        'APIAddImageMsg',
        '{}',
        'action-1',
        'http://images/test.qcow2',
        'Image'
      )
    ).rejects.toBe(error)
    expect(service.recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
    expect(service.recordActionService.recordTaskFailed).toHaveBeenCalledWith('action-1')
    expect(service.queryLongJobAction.call).not.toHaveBeenCalled()
  })

  it('keeps local uploads registered after the upload handshake result is available', async () => {
    const { service, rows } = createService()
    const result = service.customCall(
      'addImage',
      'APIAddImageMsg',
      '{"hash":"hash-1"}',
      'action-1',
      'upload://image.qcow2',
      'Image'
    )
    await jest.advanceTimersByTimeAsync(0)
    expect(rows).toEqual([])
    await jest.advanceTimersByTimeAsync(5000)
    const response = await result
    expect(JSON.parse(response.jobResult)).toEqual({ success: true, realUuid: 'long-job-1' })
    expect(rows[0]).toMatchObject({
      clientJobUuid: 'action-1',
      longJobUuid: 'long-job-1',
      progress: 0,
      state: 'RUNNING'
    })
  })

  it('keeps tracking an upload beyond 30 minutes and reports its eventual success', async () => {
    const { service, recordActionService, pubSubService } = createService()
    service.sessionId = 'session-1'
    let polls = 0
    const query = jest.fn(async () => {
      polls++
      return {
        inventories: [
          polls <= 360
            ? { uuid: 'long-job-1', state: LongJobState.Running }
            : { uuid: 'long-job-1', state: LongJobState.Succeeded }
        ]
      }
    })
    const queryMock = service.queryLongJobAction.call as jest.Mock
    queryMock.mockImplementation(query)

    const result = service.pollLongJobStatus('api-1', 'action-1')
    const settled = jest.fn()
    void result.then(settled, settled)

    // The previous implementation rejected on poll 360, exactly 30 minutes in.
    await jest.advanceTimersByTimeAsync(360 * 5000)
    expect(query).toHaveBeenCalledTimes(360)
    expect(settled).not.toHaveBeenCalled()
    expect(recordActionService.recordActionFailed).not.toHaveBeenCalled()
    expect(recordActionService.recordTaskFailed).not.toHaveBeenCalled()
    expect(pubSubService.response).not.toHaveBeenCalled()

    await jest.advanceTimersByTimeAsync(5000)
    await expect(result).resolves.toBe(
      JSON.stringify({
        realUuid: 'long-job-1',
        state: LongJobState.Succeeded,
        message: 'Task completed successfully'
      })
    )
    expect(query).toHaveBeenCalledTimes(361)
    expect(recordActionService.recordActionSuccess).toHaveBeenCalledWith('action-1')
    expect(recordActionService.recordTaskSuccess).toHaveBeenCalledWith('action-1')
    expect(recordActionService.recordActionFailed).not.toHaveBeenCalled()
    expect(recordActionService.recordTaskFailed).not.toHaveBeenCalled()
    expect(pubSubService.response).toHaveBeenCalledWith(
      expect.objectContaining({
        state: ActionTaskState.success,
        sessionId: 'session-1',
        actionId: 'action-1',
        type: 'Image'
      })
    )
  })

  it('still reports a terminal backend failure', async () => {
    const { service, recordActionService, pubSubService } = createService()
    service.sessionId = 'session-1'
    const query = jest.fn().mockResolvedValue({
      inventories: [{ uuid: 'long-job-1', state: LongJobState.Failed }]
    })
    const queryMock = service.queryLongJobAction.call as jest.Mock
    queryMock.mockImplementation(query)

    const outcome = service.pollLongJobStatus('api-1', 'action-1').then(
      () => null,
      (error: Error) => error
    )
    await jest.advanceTimersByTimeAsync(5000)

    await expect(outcome).resolves.toEqual(new Error('Long job failed with state: Failed'))
    expect(recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
    expect(recordActionService.recordTaskFailed).toHaveBeenCalledWith('action-1')
    expect(pubSubService.response).toHaveBeenCalledWith(
      expect.objectContaining({
        state: ActionTaskState.fail,
        sessionId: 'session-1',
        actionId: 'action-1',
        type: 'Image'
      })
    )
  })
})
