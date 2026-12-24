import { ModuleRef } from '@nestjs/core'
import { DataTypes, Sequelize } from 'sequelize'

import { LongJobState } from '@/common/enum'
import { ActionTaskState } from '@/common/model/action.model'
import { RecordActionServiceBase } from '@/common/record-action/record-action-base.service'

import { CronService } from './cron.service'

describe('CronService', () => {
  const originalInstanceId = process.env.INSTANCE_ID

  afterEach(() => {
    process.env.INSTANCE_ID = originalInstanceId
    jest.restoreAllMocks()
  })

  const createService = () => {
    const cronJob = {
      stop: jest.fn(),
      start: jest.fn()
    }
    const service = new CronService()
    const logger = {
      debug: jest.fn(),
      debugJson: jest.fn(),
      error: jest.fn()
    }
    const recordActionService = {
      recordActionSuspended: jest.fn().mockResolvedValue(undefined),
      recordApiSuspended: jest.fn().mockResolvedValue(undefined),
      recordTaskSuspended: jest.fn().mockResolvedValue(undefined)
    }
    const pubSubService = {
      response: jest.fn()
    }
    const zsLongJob = {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 1,
          longJobUuid: 'long-job-1',
          clientJobUuid: 'action-1',
          jobName: 'APIAddImageMsg',
          resourceType: 'Image',
          userId: 'user-1',
          state: 'SUSPENDED'
        }
      ]),
      update: jest.fn().mockResolvedValue([1])
    }

    Object.assign(service as any, {
      schedulerRegistry: {
        getCronJob: jest.fn().mockReturnValue(cronJob)
      },
      zsLongJob,
      zsAction: {
        findOne: jest.fn().mockResolvedValue({ status: 'Suspended' })
      },
      zsSession: {
        findAll: jest.fn().mockResolvedValue([{ sessionId: 'session-1' }]),
        findOne: jest.fn().mockResolvedValue({ sessionId: 'admin-session' })
      },
      zsActionApi: {
        update: jest.fn().mockResolvedValue([1])
      },
      queryLongJobAction: {
        call: jest.fn().mockResolvedValue({
          inventories: [
            {
              uuid: 'long-job-1',
              apiId: 'api-1',
              state: LongJobState.Suspended,
              jobResult: '{}'
            }
          ]
        })
      },
      getTaskProgressAction: {
        call: jest.fn()
      },
      recordActionService,
      pubSubService,
      logger
    })
    jest.spyOn(service, 'activeNode').mockResolvedValue(true)

    return {
      cronJob,
      pubSubService,
      recordActionService,
      service,
      zsLongJob,
      logger
    }
  }

  it('keeps outer operation status aligned when the long job remains suspended', async () => {
    process.env.INSTANCE_ID = '0'
    const { cronJob, pubSubService, recordActionService, service, zsLongJob } = createService()

    await service.refreshLongJob()

    expect(zsLongJob.update).toHaveBeenCalledWith({ state: 'SUSPENDED' }, { where: { id: 1 } })
    expect(recordActionService.recordActionSuspended).toHaveBeenCalledWith('action-1')
    expect(recordActionService.recordApiSuspended).toHaveBeenCalledWith('action-1')
    expect(recordActionService.recordTaskSuspended).toHaveBeenCalledWith('action-1')
    expect(pubSubService.response).toHaveBeenCalledWith(
      expect.objectContaining({
        actionId: 'action-1',
        sessionId: 'session-1',
        state: ActionTaskState.suspended,
        type: 'Image'
      })
    )
    expect(cronJob.start).toHaveBeenCalledTimes(1)
  })

  it('logs long job poll time with MN, local job, and action statuses', async () => {
    process.env.INSTANCE_ID = '0'
    const { logger, service } = createService()

    await service.refreshLongJob()

    expect(logger.debugJson).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'uploadResume',
        stage: 'longjob-polled',
        actionId: 'action-1',
        longJobUuid: 'long-job-1',
        localState: 'SUSPENDED',
        remoteState: LongJobState.Suspended,
        actionStatus: 'Suspended',
        triggerTime: expect.any(String)
      })
    )
  })

  it('syncs operation status with long job actionId when it differs from clientJobUuid', async () => {
    process.env.INSTANCE_ID = '0'
    const { pubSubService, recordActionService, service, zsLongJob } = createService()
    zsLongJob.findAll.mockResolvedValueOnce([
      {
        id: 1,
        longJobUuid: 'long-job-1',
        actionId: 'action-real',
        clientJobUuid: 'action-client',
        jobName: 'APIAddImageMsg',
        resourceType: 'Image',
        userId: 'user-1',
        state: 'SUSPENDED'
      }
    ])

    await service.refreshLongJob()

    expect(recordActionService.recordActionSuspended).toHaveBeenCalledWith('action-real')
    expect(recordActionService.recordApiSuspended).toHaveBeenCalledWith('action-real')
    expect(recordActionService.recordTaskSuspended).toHaveBeenCalledWith('action-real')
    expect(pubSubService.response).toHaveBeenCalledWith(
      expect.objectContaining({
        actionId: 'action-real',
        sessionId: 'session-1',
        state: ActionTaskState.suspended
      })
    )
  })

  it.each([
    {
      name: 'success',
      state: LongJobState.Succeeded,
      jobResult: '{}',
      outcome: ['SUCCESS', 100, 'Success', 'Success', ActionTaskState.success]
    },
    {
      name: 'failure',
      state: LongJobState.Failed,
      jobResult: '{"error":"failed"}',
      outcome: ['FAILED', 0, 'Failed', 'Failed', ActionTaskState.fail]
    },
    {
      name: 'failure inside a succeeded job result',
      state: LongJobState.Succeeded,
      jobResult: '[{"success":false}]',
      outcome: ['FAILED', 0, 'Failed', 'Failed', ActionTaskState.fail]
    },
    {
      name: 'cancellation',
      state: LongJobState.Canceled,
      jobResult: '{}',
      outcome: ['CANCELED', 100, 'Canceled', 'Canceled', ActionTaskState.fail]
    },
    {
      name: 'missing job',
      outcome: ['UNKNOWN', 100, 'Exception', 'Failed', ActionTaskState.success]
    }
  ])('rolls back failed $name writes before retry', async ({ state, jobResult, outcome }) => {
    const [longJobState, progress, operationStatus, apiStatus, notificationState] = outcome
    process.env.INSTANCE_ID = '0'
    const { service, pubSubService, logger, cronJob } = createService()
    const sequelize = new Sequelize({
      dialect: 'sqlite',
      storage: ':memory:',
      logging: false,
      define: { timestamps: false }
    })
    const operationColumns = { status: DataTypes.STRING, lastOpDate: DataTypes.DATE }
    const zsAction = sequelize.define('action', {
      ...operationColumns,
      actionId: DataTypes.STRING,
      progress: DataTypes.INTEGER
    })
    const zsActionTask = sequelize.define('task', { ...operationColumns, taskId: DataTypes.STRING })
    const zsActionApi = sequelize.define('api', {
      ...operationColumns,
      apiId: DataTypes.STRING,
      taskId: DataTypes.STRING,
      resp: DataTypes.JSON
    })
    const zsLongJob = sequelize.define('longJob', {
      state: DataTypes.STRING,
      progress: DataTypes.INTEGER,
      longJobUuid: DataTypes.STRING,
      actionId: DataTypes.STRING,
      clientJobUuid: DataTypes.STRING,
      jobName: DataTypes.STRING,
      userId: DataTypes.STRING,
      resourceType: DataTypes.STRING
    })
    const recorder = new RecordActionServiceBase({} as ModuleRef)
    Object.assign(recorder, {
      zsAction,
      zsActionTask,
      zsActionApi,
      logger,
      cacheService: { get: jest.fn() }
    })
    const inventory = state ? { apiId: 'api-1', state, jobResult } : null
    Object.assign(service, {
      sequelize,
      zsLongJob,
      zsAction,
      zsActionApi,
      recordActionService: recorder,
      queryLongJobAction: {
        call: jest.fn().mockResolvedValue({ inventories: inventory ? [inventory] : [] })
      }
    })
    try {
      await sequelize.sync()
      const action = await zsAction.create({
        actionId: 'action-real',
        status: 'Running',
        progress: 99
      })
      const task = await zsActionTask.create({ taskId: 'action-real', status: 'Running' })
      const api = await zsActionApi.create({
        apiId: 'api-1',
        taskId: 'action-real',
        status: 'Running'
      })
      const longJob = await zsLongJob.create({
        longJobUuid: 'long-job-1',
        actionId: 'action-real',
        clientJobUuid: 'action-client',
        jobName: 'APIAddImageMsg',
        userId: 'user-1',
        resourceType: 'Image',
        state: 'RUNNING',
        progress: 99
      })
      const error = new Error('Temporary API status write failure')
      const afterCommit = jest.fn()
      let failStatusWrite = true
      zsActionApi.beforeBulkUpdate(({ fields, transaction }) => {
        if (!fields?.includes('status')) {
          return
        }
        transaction?.afterCommit(afterCommit)
        if (failStatusWrite) {
          failStatusWrite = false
          throw error
        }
      })

      await service.refreshLongJob()
      expect((await action.reload()).get()).toMatchObject({ status: 'Running', progress: 99 })
      expect((await longJob.reload()).get()).toMatchObject({ state: 'RUNNING', progress: 99 })
      expect((await task.reload()).get('status')).toBe('Running')
      expect((await api.reload()).get()).toMatchObject({ status: 'Running', resp: null })
      expect(logger.error).toHaveBeenCalledWith(error)
      expect(pubSubService.response).not.toHaveBeenCalled()
      expect(afterCommit).not.toHaveBeenCalled()
      expect(cronJob.start).toHaveBeenCalledTimes(1)

      await service.refreshLongJob()
      expect((await action.reload()).get()).toMatchObject({
        status: operationStatus,
        progress: 100
      })
      expect((await longJob.reload()).get()).toMatchObject({ state: longJobState, progress })
      expect((await task.reload()).get('status')).toBe(operationStatus)
      expect((await api.reload()).get()).toMatchObject({ status: apiStatus, resp: inventory })
      expect(pubSubService.response).toHaveBeenCalledWith(
        expect.objectContaining({ actionId: 'action-real', state: notificationState })
      )
      expect(afterCommit).toHaveBeenCalledTimes(1)
      expect(afterCommit.mock.invocationCallOrder[0]).toBeLessThan(
        pubSubService.response.mock.invocationCallOrder[0]
      )

      await service.refreshLongJob()
      expect(pubSubService.response).toHaveBeenCalledTimes(1)
    } finally {
      await sequelize.close()
    }
  })

  describe('operation progress lifecycle', () => {
    const createProgressService = (overrides: Record<string, unknown> = {}) => {
      process.env.INSTANCE_ID = '0'
      const { service, cronJob } = createService()
      const action = {
        id: 1,
        actionId: 'action-1',
        status: 'Running',
        progress: 0,
        createDate: new Date(Date.now()),
        longjobs: [],
        operationTasks: [{ taskId: 'task-1', status: 'Running', operationApis: [] }],
        ...overrides
      }
      const zsAction = {
        findAll: jest.fn(async () => (action.status === 'Running' ? [action] : [])),
        update: jest.fn(
          async (values: { progress: number }, options: { where: { status: string } }) => {
            if (action.status !== options.where.status) {
              return [0]
            }
            Object.assign(action, values)
            return [1]
          }
        )
      }
      Object.assign(service, { zsAction })
      return { service, action, zsAction, cronJob }
    }

    it('advances an unfinished initialization estimate but never reaches 100', async () => {
      const clock = jest.spyOn(Date, 'now').mockReturnValue(0)
      const { service, action } = createProgressService()
      const samples: number[] = []
      for (const elapsed of [10_000, 30_000, 60_000, 600_000, 86_400_000]) {
        clock.mockReturnValue(elapsed)
        await service.refreshOpreationLog()
        samples.push(action.progress)
        expect(action.status).toBe('Running')
      }
      expect(samples).toEqual([90, 96, 98, 99, 99])
    })

    it('does not use a finished child API as parent completion', async () => {
      jest.spyOn(Date, 'now').mockReturnValue(10_000)
      const { service, action } = createProgressService({
        createDate: new Date(0),
        operationTasks: [
          {
            taskId: 'task-1',
            status: 'Running',
            operationApis: [{ longjob: { progress: 100, state: 'SUCCESS' } }]
          }
        ]
      })
      await service.refreshOpreationLog()
      expect(action).toMatchObject({ status: 'Running', progress: 90 })
    })

    it('combines settled tasks and running estimates without advancing suspended tasks', async () => {
      jest.spyOn(Date, 'now').mockReturnValue(1_000)
      const { service, action } = createProgressService({
        createDate: new Date(0),
        operationTasks: [
          { status: 'Success' },
          { status: 'Failed' },
          { status: 'Suspended' },
          { status: 'Running' }
        ]
      })
      await service.refreshOpreationLog()
      expect(action.progress).toBe(62)
    })

    it('does not move backwards when a running task is suspended', async () => {
      jest.spyOn(Date, 'now').mockReturnValue(10_000)
      const task = { status: 'Running' }
      const { service, action } = createProgressService({
        createDate: new Date(0),
        operationTasks: [task]
      })
      await service.refreshOpreationLog()
      expect(action.progress).toBe(90)
      task.status = 'Suspended'
      await service.refreshOpreationLog()
      expect(action.progress).toBe(90)
    })

    it('caps settled child tasks at 99 until the parent lifecycle commits completion', async () => {
      const { service, action } = createProgressService({
        operationTasks: [{ status: 'Success' }, { status: 'Failed' }]
      })
      await service.refreshOpreationLog()
      expect(action).toMatchObject({ status: 'Running', progress: 99 })
    })

    it('waits for upload handshake registration before following measured progress', async () => {
      const clock = jest.spyOn(Date, 'now').mockReturnValue(0)
      const longjobs: { progress: number }[] = []
      const { service, action } = createProgressService({
        longjobs,
        operationTasks: [{ taskId: 'action-1', status: 'Running' }]
      })
      const samples: number[] = []
      for (const elapsed of [3_000, 10_000, 60_000]) {
        clock.mockReturnValue(elapsed)
        await service.refreshOpreationLog()
        samples.push(action.progress)
      }
      longjobs.push({ progress: 0 })
      for (const progress of [0, 27, 49, 100]) {
        longjobs[0].progress = progress
        await service.refreshOpreationLog()
        samples.push(action.progress)
        expect(action.status).toBe('Running')
      }
      expect(samples).toEqual([0, 0, 0, 0, 27, 49, 99])
    })

    it('retains measured progress when a standalone long job snapshot is temporarily absent', async () => {
      jest.spyOn(Date, 'now').mockReturnValue(600_000)
      const { service, action } = createProgressService({
        createDate: new Date(0),
        progress: 42,
        operationTasks: [{ taskId: 'action-1', status: 'Running' }]
      })
      await service.refreshOpreationLog()
      expect(action).toMatchObject({ status: 'Running', progress: 42 })
    })

    it('still caps a stale 100 percent while standalone long job registration is pending', async () => {
      const { service, action } = createProgressService({
        progress: 100,
        operationTasks: [{ taskId: 'action-1', status: 'Running' }]
      })
      await service.refreshOpreationLog()
      expect(action).toMatchObject({ status: 'Running', progress: 99 })
    })

    it.each([42, 99.9, 100])(
      'uses real long job progress %s instead of elapsed time',
      async progress => {
        jest.spyOn(Date, 'now').mockReturnValue(600_000)
        const { service, action } = createProgressService({
          createDate: new Date(0),
          longjobs: [{ progress, clientJobUuid: 'action-1', state: 'RUNNING' }],
          operationTasks: [{ taskId: 'action-1', status: 'Running' }]
        })
        await service.refreshOpreationLog()
        expect(action).toMatchObject({
          status: 'Running',
          progress: Math.min(99, Math.floor(progress))
        })
      }
    )

    it.each([100, 120, -1, NaN])('repairs invalid persisted progress %s', async progress => {
      const { service, action } = createProgressService({
        progress,
        longjobs: [{ progress: 100, clientJobUuid: 'action-1', state: 'RUNNING' }],
        operationTasks: [{ taskId: 'action-1', status: 'Running' }]
      })
      await service.refreshOpreationLog()
      expect(action).toMatchObject({ status: 'Running', progress: 99 })
    })

    it.each([-1, NaN, Infinity])(
      'keeps valid progress when the measured sample is invalid: %s',
      async progress => {
        const { service, action } = createProgressService({
          progress: 42,
          longjobs: [{ progress, clientJobUuid: 'action-1', state: 'RUNNING' }],
          operationTasks: [{ taskId: 'action-1', status: 'Running' }]
        })
        await service.refreshOpreationLog()
        expect(action.progress).toBe(42)
      }
    )

    it('keeps empty task snapshots finite', async () => {
      const { service, action, cronJob } = createProgressService({ operationTasks: [] })
      await service.refreshOpreationLog()
      expect(action.progress).toBe(0)
      expect(cronJob.start).toHaveBeenCalledTimes(1)
    })

    it.each(['Success', 'Failed', 'Exception'])(
      'does not overwrite concurrent parent %s / 100',
      async status => {
        const { service, action } = createProgressService()
        Object.assign(service, {
          zsAction: {
            findAll: async () => {
              const snapshot = { ...action }
              Object.assign(action, { status, progress: 100 })
              return [snapshot]
            },
            update: async (
              values: { progress: number },
              options: { where: { status: string } }
            ) => {
              if (action.status === options.where.status) {
                Object.assign(action, values)
              }
            }
          }
        })
        await service.refreshOpreationLog()
        expect(action).toMatchObject({ status, progress: 100 })
      }
    )
  })
})
