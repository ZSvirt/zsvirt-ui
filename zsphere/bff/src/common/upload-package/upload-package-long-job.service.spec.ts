jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/api/zstack/QueryLongJobAction', () => ({
  QueryLongJobAction: class QueryLongJobAction {}
}))

jest.mock('@/api/zstack/QueryGlobalConfigAction', () => ({
  QueryGlobalConfigAction: class QueryGlobalConfigAction {}
}))
jest.mock('@/common/long-job/long-job.service', () => ({
  LongJobService: class LongJobService {}
}))

jest.mock('@/common/pub-sub/pub-sub.service', () => ({
  PubSubService: class PubSubService {}
}))

jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: {
    stringify: jest.fn(() => 'query systemTag')
  },
  ZOp: {
    eq: 'eq',
    like: 'like'
  }
}))

import { UploadPackageLongJobService } from './upload-package-long-job.service'

class TestUploadPackageLongJobService extends UploadPackageLongJobService {
  protected get pollIntervalMs(): number {
    return 0
  }
}

describe('UploadPackageLongJobService', () => {
  it('falls back to the default poll interval when its environment value is invalid', () => {
    const originalPollInterval = process.env.ZSV_UPLOAD_PACKAGE_LONG_JOB_POLL_INTERVAL_MS
    process.env.ZSV_UPLOAD_PACKAGE_LONG_JOB_POLL_INTERVAL_MS = 'invalid'
    const service = new UploadPackageLongJobService() as any

    try {
      expect(service.pollIntervalMs).toBe(1000)
    } finally {
      if (originalPollInterval === undefined) {
        delete process.env.ZSV_UPLOAD_PACKAGE_LONG_JOB_POLL_INTERVAL_MS
      } else {
        process.env.ZSV_UPLOAD_PACKAGE_LONG_JOB_POLL_INTERVAL_MS = originalPollInterval
      }
    }
  })

  const createService = () => {
    const service = new TestUploadPackageLongJobService() as any

    service._context = {
      req: {
        headers: {
          'x-session-id': 'session-1'
        }
      }
    }
    service._zsSession = {
      findOne: jest.fn().mockResolvedValue({ userId: 'user-1' })
    }
    service.zsLongJob = {
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue([1])
    }
    service.recordActionService = {
      recordActionStart: jest.fn().mockResolvedValue(undefined),
      recordTaskStart: jest.fn().mockResolvedValue(undefined),
      recordActionFailed: jest.fn().mockResolvedValue(undefined),
      recordTaskFailed: jest.fn().mockResolvedValue(undefined)
    }
    service.submitLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          apiId: 'api-1',
          uuid: 'long-job-1'
        }
      })
    }
    service.queryLongJobAction = {
      call: jest.fn()
    }
    service.queryGlobalConfigAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [{ value: '60', defaultValue: '60' }]
      })
    }
    service.pubSubService = {
      response: jest.fn()
    }
    const logger = {
      debugJson: jest.fn(),
      warnJson: jest.fn()
    }
    service.logger = logger
    service.zqlService = {
      call: jest.fn()
    }

    return {
      service: service as TestUploadPackageLongJobService & Record<string, any>,
      logger
    }
  }

  const callUpload = (service: TestUploadPackageLongJobService & Record<string, any>) =>
    service.customCall(
      'upload migration package',
      'APIUploadSoftwarePackageToBackupStorageMsg',
      JSON.stringify({
        hash: 'hash-1',
        url: 'upload://package.tar.gz'
      }),
      'action-1',
      'upload://package.tar.gz',
      'MigrationService'
    )

  it('rejects with an Error when upload long job polling rejects a non-Error object', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockRejectedValue({
      code: 'SYS.1000',
      message: 'query failed'
    })

    const error = await callUpload(service).catch(error => error)

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toContain('query failed')
    expect(service.recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
    expect(service.recordActionService.recordTaskFailed).toHaveBeenCalledWith('action-1')
    expect((service as any).zsLongJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        progress: 0,
        state: 'FAILED'
      }),
      { where: { longJobUuid: 'long-job-1' } }
    )
    expect(service.pubSubService.response).toHaveBeenCalledWith(
      expect.objectContaining({
        actionId: 'action-1',
        sessionId: 'session-1',
        state: 'fail',
        type: 'MigrationService'
      })
    )
    const responseMock = service.pubSubService.response as jest.Mock
    expect(responseMock.mock.calls[0][0].error).toBe(JSON.stringify({ message: 'query failed' }))
    expect(responseMock.mock.calls[0][0].error).not.toContain('stack')
  })

  it('keeps failure notification best effort when polling rejects a string', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockRejectedValue('query failed')
    ;(service.pubSubService.response as jest.Mock).mockImplementation(() => {
      throw new Error('subscriber unavailable')
    })
    const consoleError = jest.spyOn(console, 'error').mockImplementation()

    try {
      await expect(callUpload(service)).rejects.toThrow('query failed')
      expect(consoleError).toHaveBeenCalledWith(
        'Failed to notify upload package long job failure:',
        expect.any(Error)
      )
    } finally {
      consoleError.mockRestore()
    }
  })

  it('normalizes software package upload target from system tag', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({
            inventory: {
              uuid: 'software-package-1'
            }
          })
        }
      ]
    })
    ;(service.zqlService.call as jest.Mock).mockResolvedValue({
      results: [
        {
          inventories: [
            {
              tag: 'uploadUrl::http://upload-target.local/package'
            }
          ]
        }
      ]
    })

    const result = await callUpload(service)
    const jobResult = JSON.parse(result.jobResult)

    expect(result.actionId).toBe('action-1')
    expect(jobResult.realUuid).toBe('real-long-job-1')
    expect(jobResult.inventory.uuid).toBe('software-package-1')
    expect(jobResult.inventory.softwarePackageUuid).toBe('software-package-1')
    expect(jobResult.inventory.artifactUuid).toBe('software-package-1')
    expect(jobResult.inventory.uploadFileUrl).toBe('http://upload-target.local/package')
    expect(jobResult.inventory.softwarePackageUploadUrl).toBe('http://upload-target.local/package')
    expect(jobResult.inventory.uploadUrl).toBe('http://upload-target.local/package')
    expect(service.queryGlobalConfigAction.call).toHaveBeenCalledTimes(1)
    expect(service.queryGlobalConfigAction.call).toHaveBeenCalledWith(
      {
        conditions: [
          { key: 'category', op: 'eq', value: 'softwarePackage' },
          {
            key: 'name',
            op: 'eq',
            value: 'upload.max.idle.duration.in.seconds'
          }
        ]
      },
      { sessionId: 'session-1', actionId: 'action-1' },
      false
    )
  })

  it('keeps polling when the submitted upload long job is temporarily missing', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock)
      .mockResolvedValueOnce({ inventories: [] })
      .mockResolvedValueOnce({
        inventories: [
          {
            uuid: 'real-long-job-1',
            state: 'Running',
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'software-package-1',
                softwarePackageUploadUrl: 'http://upload-target.local/package'
              }
            })
          }
        ]
      })

    const result = await callUpload(service)
    const jobResult = JSON.parse(result.jobResult)

    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
    expect(jobResult.realUuid).toBe('real-long-job-1')
    expect(jobResult.inventory.softwarePackageUploadUrl).toBe('http://upload-target.local/package')
  })

  it('fails immediately when the submitted long job has no state', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1'
        }
      ]
    })

    await expect(callUpload(service)).rejects.toThrow(
      'cannot provide upload target in state: Unknown'
    )
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
  })

  it('fails the upload action when initial long job polling times out', async () => {
    const { service } = createService()
    ;(service.queryGlobalConfigAction.call as jest.Mock).mockResolvedValue({
      inventories: [{ value: '0' }]
    })
    const dateNow = jest
      .spyOn(Date, 'now')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValue(1)
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({ inventories: [] })

    try {
      const error = await callUpload(service).catch(error => error)

      expect(error).toBeInstanceOf(Error)
      expect(error.message).toContain('checks=1')
      expect(error.message).toContain('timeoutMs=0')
      expect(service.recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
      expect(service.recordActionService.recordTaskFailed).toHaveBeenCalledWith('action-1')
      expect((service as any).zsLongJob.update).toHaveBeenCalledWith(
        expect.objectContaining({
          progress: 0,
          state: 'FAILED'
        }),
        { where: { longJobUuid: 'long-job-1' } }
      )
    } finally {
      dateNow.mockRestore()
    }
  })

  it('keeps polling while a running upload target is incomplete', async () => {
    const { service, logger } = createService()
    ;(service.queryLongJobAction.call as jest.Mock)
      .mockResolvedValueOnce({
        inventories: [
          {
            uuid: 'real-long-job-1',
            state: 'Running',
            jobResult: JSON.stringify({ inventory: { uuid: 'software-package-1' } })
          }
        ]
      })
      .mockResolvedValueOnce({
        inventories: [
          {
            uuid: 'real-long-job-1',
            state: 'Running',
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'software-package-1',
                uploadUrl: 'http://upload-target.local/package'
              }
            })
          }
        ]
      })
    ;(service.zqlService.call as jest.Mock).mockResolvedValue({ results: [] })

    await expect(callUpload(service)).resolves.toMatchObject({ actionId: 'action-1' })
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
    expect(service.recordActionService.recordActionFailed).not.toHaveBeenCalled()
    expect(logger.debugJson).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'uploadPackage',
        stage: 'upload-job-target-not-ready',
        actionId: 'action-1',
        longJobUuid: 'api-1',
        pollCount: 1,
        state: 'Running',
        reason: 'Upload package long job result is missing upload target'
      })
    )
    expect(logger.debugJson).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'uploadPackage',
        stage: 'upload-job-target-ready',
        actionId: 'action-1',
        longJobUuid: 'api-1',
        pollCount: 2,
        state: 'Running'
      })
    )
    expect(JSON.stringify(logger.debugJson.mock.calls)).not.toContain(
      'http://upload-target.local/package'
    )
  })

  it('fails when long job reaches a terminal state without jobResult', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Failed'
        }
      ]
    })

    const error = await callUpload(service).catch(error => error)

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toContain('cannot provide upload target in state: Failed')
    expect(service.recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
    expect(service.recordActionService.recordTaskFailed).toHaveBeenCalledWith('action-1')
    expect((service as any).zsLongJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        progress: 0,
        state: 'FAILED'
      }),
      { where: { longJobUuid: 'long-job-1' } }
    )
  })

  it('does not infer submission system tags from upload job data', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({
            inventory: {
              uuid: 'software-package-1',
              uploadFileUrl: 'http://upload-target.local/package'
            }
          })
        }
      ]
    })

    await callUpload(service)

    const [param] = (service.submitLongJobAction.call as jest.Mock).mock.calls[0]
    expect(param).toEqual({
      jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
      jobData: JSON.stringify({
        hash: 'hash-1',
        url: 'upload://package.tar.gz'
      })
    })
  })

  it('forwards caller-provided system tags to the default long job submission', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({
            inventory: {
              uuid: 'software-package-1',
              uploadFileUrl: 'http://upload-target.local/package'
            }
          })
        }
      ]
    })

    await service.customCall(
      'upload migration package',
      'APIUploadSoftwarePackageToBackupStorageMsg',
      JSON.stringify({
        hash: 'hash-1',
        url: 'upload://package.tar.gz'
      }),
      'action-1',
      'upload://package.tar.gz',
      'MigrationService',
      {
        systemTags: ['uploadSoftwarePackage::hash-1']
      } as any
    )

    const [param] = (service.submitLongJobAction.call as jest.Mock).mock.calls[0]
    expect(param).toEqual({
      jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
      jobData: JSON.stringify({
        hash: 'hash-1',
        url: 'upload://package.tar.gz'
      }),
      systemTags: ['uploadSoftwarePackage::hash-1']
    })
  })

  it('keeps the existing six-argument URL upload call backward compatible', async () => {
    const { service } = createService()

    await expect(
      service.customCall(
        'upload migration package',
        'APIUploadSoftwarePackageToBackupStorageMsg',
        JSON.stringify({
          url: 'https://example.com/package.tar.gz'
        }),
        'action-url-1',
        'https://example.com/package.tar.gz',
        'MigrationService'
      )
    ).resolves.toEqual({
      actionId: 'action-url-1'
    })

    expect(service.submitLongJobAction.call).toHaveBeenCalledWith(
      {
        jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
        jobData: JSON.stringify({
          url: 'https://example.com/package.tar.gz'
        })
      },
      {
        actionId: 'action-url-1',
        taskId: 'action-url-1'
      }
    )
    expect(service.queryLongJobAction.call).not.toHaveBeenCalled()
    expect(service.queryGlobalConfigAction.call).not.toHaveBeenCalled()
  })

  it('uses the fallback timeout and still submits when the config query fails', async () => {
    const { service, logger } = createService()
    const configError = new Error('global config unavailable')
    ;(service.queryGlobalConfigAction.call as jest.Mock).mockRejectedValue(configError)
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({
            inventory: {
              uuid: 'software-package-1',
              uploadUrl: 'http://upload-target.local/package'
            }
          })
        }
      ]
    })
    await expect(callUpload(service)).resolves.toMatchObject({ actionId: 'action-1' })
    expect(service.submitLongJobAction.call).toHaveBeenCalledTimes(1)
    expect(logger.warnJson).toHaveBeenCalledWith({
      type: 'uploadPackage',
      stage: 'upload-job-poll-timeout-config-fallback',
      actionId: 'action-1',
      reason: 'global config unavailable',
      timeoutMs: 48_000
    })
  })

  it('accepts a complete succeeded target without another poll', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Succeeded',
          jobResult: JSON.stringify({
            inventory: {
              uuid: 'software-package-1',
              uploadUrl: 'http://upload-target.local/package'
            }
          })
        }
      ]
    })

    await expect(callUpload(service)).resolves.toMatchObject({ actionId: 'action-1' })
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
  })

  it('fails a succeeded long job with an incomplete target without retrying', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Succeeded',
          jobResult: JSON.stringify({ inventory: { uuid: 'software-package-1' } })
        }
      ]
    })
    ;(service.zqlService.call as jest.Mock).mockResolvedValue({ results: [] })

    await expect(callUpload(service)).rejects.toThrow(
      'finished with incomplete upload target: Upload package long job result is missing upload target'
    )
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
  })

  it.each([
    undefined,
    JSON.stringify({
      inventory: {
        uuid: 'waiting-package',
        uploadUrl: 'http://upload-target.local/waiting'
      }
    })
  ])('waits for Running before accepting a Waiting target (%s)', async jobResult => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock)
      .mockResolvedValueOnce({
        inventories: [{ uuid: 'real-long-job-1', state: 'WAITING', jobResult }]
      })
      .mockResolvedValueOnce({
        inventories: [
          {
            uuid: 'real-long-job-1',
            state: 'Running',
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'running-package',
                uploadUrl: 'http://upload-target.local/running'
              }
            })
          }
        ]
      })

    const result = await callUpload(service)

    expect(JSON.parse(result.jobResult).artifactUuid).toBe('running-package')
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
    expect(service.recordActionService.recordActionFailed).not.toHaveBeenCalled()
    const recordedJobs = Reflect.get(service, 'zsLongJob')
    expect(recordedJobs.create).toHaveBeenCalledTimes(1)
  })

  it('keeps persistent Waiting within the original poll deadline', async () => {
    const { service } = createService()
    let now = 100
    const dateNow = jest.spyOn(Date, 'now').mockImplementation(() => now)
    Object.defineProperty(service, 'pollIntervalMs', { get: () => 600 })
    const sleep = jest.fn().mockImplementation(async (ms: number) => {
      now += ms
    })
    Object.defineProperty(service, 'sleep', { value: sleep })
    ;(service.queryGlobalConfigAction.call as jest.Mock).mockResolvedValue({
      inventories: [{ value: '1' }]
    })
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [{ uuid: 'real-long-job-1', state: 'Waiting' }]
    })

    try {
      await expect(callUpload(service)).rejects.toThrow('state=Waiting')
      expect(now).toBe(1100)
      expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
      expect(sleep.mock.calls).toEqual([[600], [400]])
      expect(service.recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
      const recordedJobs = Reflect.get(service, 'zsLongJob')
      expect(recordedJobs.update).toHaveBeenCalledWith(
        expect.objectContaining({ state: 'FAILED' }),
        { where: { longJobUuid: 'long-job-1' } }
      )
    } finally {
      dateNow.mockRestore()
    }
  })

  it.each(['Failed', 'Canceled'])('reports %s after Waiting without another poll', async state => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock)
      .mockResolvedValueOnce({ inventories: [{ state: 'Waiting' }] })
      .mockResolvedValueOnce({ inventories: [{ state }] })

    await expect(callUpload(service)).rejects.toThrow(`state: ${state}`)
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
    expect(service.recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
  })

  it.each(['Suspended', 'Canceling', 'Canceled', 'Failed', 'Unknown'])(
    'rejects a complete target in non-running state %s',
    async state => {
      const { service } = createService()
      ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
        inventories: [
          {
            uuid: 'real-long-job-1',
            state,
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'software-package-1',
                uploadUrl: 'http://upload-target.local/package'
              }
            })
          }
        ]
      })

      await expect(callUpload(service)).rejects.toThrow(
        `cannot provide upload target in state: ${state}`
      )
      expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
    }
  )

  it('allows a zero-timeout target observed exactly at the deadline', async () => {
    const { service } = createService()
    ;(service.queryGlobalConfigAction.call as jest.Mock).mockResolvedValue({
      inventories: [{ value: '0' }]
    })
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({
            inventory: {
              uuid: 'software-package-1',
              uploadUrl: 'http://upload-target.local/package'
            }
          })
        }
      ]
    })
    const dateNow = jest.spyOn(Date, 'now').mockReturnValue(100)

    try {
      await expect(callUpload(service)).resolves.toMatchObject({ actionId: 'action-1' })
    } finally {
      dateNow.mockRestore()
    }
  })

  it('times out when a complete target response arrives after the deadline', async () => {
    const { service } = createService()
    ;(service.queryGlobalConfigAction.call as jest.Mock).mockResolvedValue({
      inventories: [{ value: '0' }]
    })
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({
            inventory: {
              uuid: 'software-package-1',
              uploadUrl: 'http://upload-target.local/package'
            }
          })
        }
      ]
    })
    const dateNow = jest
      .spyOn(Date, 'now')
      .mockReturnValueOnce(100)
      .mockReturnValueOnce(100)
      .mockReturnValue(101)

    try {
      await expect(callUpload(service)).rejects.toThrow('timeoutMs=0')
      expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
    } finally {
      dateNow.mockRestore()
    }
  })

  it('starts an opt-out poll timeout after recording the long job', async () => {
    const { service } = createService()
    service.record = jest.fn().mockImplementation(async () => {
      Date.now()
    })
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({ inventory: { uuid: 'platform-package-1' } })
        }
      ]
    })
    const dateNow = jest.spyOn(Date, 'now').mockReturnValueOnce(0).mockReturnValue(100)

    try {
      await expect(
        service.customCall(
          'upload platform package',
          'APIUploadPlatformServicePackageMsg',
          JSON.stringify({ url: 'upload://platform.qcow2' }),
          'action-platform-1',
          'upload://platform.qcow2',
          'PlatformService',
          {
            pollTimeoutMs: 50,
            targetReadinessPolling: false,
            normalizeTarget: jobResult => jobResult
          }
        )
      ).resolves.toMatchObject({ actionId: 'action-platform-1' })
      expect(service.record).toHaveBeenCalledTimes(1)
      expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
    } finally {
      dateNow.mockRestore()
    }
  })

  it('lets an opt-out poll start exactly at the legacy deadline', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock)
      .mockResolvedValueOnce({ inventories: [] })
      .mockResolvedValueOnce({
        inventories: [
          {
            uuid: 'real-long-job-1',
            state: 'Running',
            jobResult: JSON.stringify({ inventory: { uuid: 'platform-package-1' } })
          }
        ]
      })
    const dateNow = jest.spyOn(Date, 'now').mockReturnValueOnce(0).mockReturnValue(50)

    try {
      await expect(
        (service as any).pollUploadLongJobResult(
          'api-1',
          {
            actionId: 'action-1',
            actionInfo: {},
            isLocalUpload: true,
            sessionId: 'session-1'
          },
          0,
          50,
          false,
          jest.fn()
        )
      ).resolves.toMatchObject({ realUuid: 'real-long-job-1' })
      expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
    } finally {
      dateNow.mockRestore()
    }
  })

  it('keeps the full poll interval for an opt-out legacy poll', async () => {
    const { service } = createService()
    Object.defineProperty(service, 'pollIntervalMs', {
      configurable: true,
      get: () => 100
    })
    ;(service as any).sleep = jest.fn().mockResolvedValue(undefined)
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({ inventories: [] })
    const dateNow = jest.spyOn(Date, 'now').mockReturnValueOnce(0).mockReturnValue(51)

    try {
      await expect(
        (service as any).pollUploadLongJobResult(
          'api-1',
          {
            actionId: 'action-1',
            actionInfo: {},
            isLocalUpload: true,
            sessionId: 'session-1'
          },
          0,
          50,
          false,
          jest.fn()
        )
      ).rejects.toThrow('timeoutMs=50')
      expect((service as any).sleep).toHaveBeenCalledWith(100)
      expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
    } finally {
      dateNow.mockRestore()
    }
  })

  it('runs a feature strategy inside the common upload lifecycle', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({
            targetResourceUuid: 'platform-package-1'
          })
        }
      ]
    })
    const submit = jest.fn().mockResolvedValue({
      response: {
        kind: 'platform'
      },
      longJobUuid: 'submitted-long-job-1',
      longJobQueryUuid: 'query-long-job-1'
    })
    const normalizeTarget = jest.fn().mockImplementation(jobResult => ({
      ...jobResult,
      artifactUuid: 'platform-package-1',
      uploadUrl: 'http://example.com/platform-upload'
    }))
    const complete = jest.fn().mockImplementation(context => ({
      actionId: context.actionId,
      longJobUuid: context.longJobUuid,
      jobResult: context.uploadResult?.serializedJobResult
    }))

    await expect(
      service.customCall(
        'upload platform package',
        'APIUploadPlatformServicePackageMsg',
        JSON.stringify({
          hash: 'platform-hash',
          url: 'upload://platform.qcow2'
        }),
        'action-platform-1',
        'upload://platform.qcow2',
        'PlatformService',
        {
          submit,
          normalizeTarget,
          complete
        }
      )
    ).resolves.toMatchObject({
      actionId: 'action-platform-1',
      longJobUuid: 'submitted-long-job-1'
    })

    expect(submit).toHaveBeenCalledTimes(1)
    expect(service.submitLongJobAction.call).not.toHaveBeenCalled()
    expect(service.recordActionService.recordActionStart).toHaveBeenCalledTimes(1)
    expect(service.recordActionService.recordTaskStart).toHaveBeenCalledTimes(1)
    expect((service as any).zsLongJob.create).toHaveBeenCalledWith(
      expect.objectContaining({
        clientJobUuid: 'action-platform-1',
        longJobUuid: 'submitted-long-job-1',
        resourceType: 'PlatformService'
      })
    )
    expect(service.queryLongJobAction.call).toHaveBeenCalledWith(
      {
        conditions: [{ key: 'apiId', value: 'query-long-job-1' }]
      },
      {
        sessionId: 'session-1'
      }
    )
    expect(normalizeTarget).toHaveBeenCalledTimes(1)
    expect(complete).toHaveBeenCalledTimes(1)
  })

  it('uses one feature error normalizer for caller and notification targets', async () => {
    const { service } = createService()
    const normalizeError = jest.fn((error, target) =>
      target === 'notification'
        ? new Error('subscription description')
        : new Error('graphql details')
    )

    await expect(
      service.customCall(
        'upload platform package',
        'APIUploadPlatformServicePackageMsg',
        JSON.stringify({
          url: 'https://example.com/platform.qcow2'
        }),
        'action-platform-error',
        'https://example.com/platform.qcow2',
        'PlatformService',
        {
          submit: jest.fn().mockRejectedValue({
            details: 'graphql details',
            description: 'subscription description'
          }),
          normalizeError
        }
      )
    ).rejects.toThrow('graphql details')

    expect(normalizeError).toHaveBeenNthCalledWith(1, expect.any(Object), 'caller')
    expect(normalizeError).toHaveBeenNthCalledWith(2, expect.any(Object), 'notification')
    expect(service.pubSubService.response).toHaveBeenCalledWith(
      expect.objectContaining({
        actionId: 'action-platform-error',
        error: JSON.stringify({
          message: 'subscription description'
        })
      })
    )
  })

  it('fails before recording when the default submit response has no long job inventory', async () => {
    const { service } = createService()
    ;(service.submitLongJobAction.call as jest.Mock).mockResolvedValue({})

    const error = await callUpload(service).catch(error => error)

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toContain('submit did not return uuid')
    expect((service as any).zsLongJob.create).not.toHaveBeenCalled()
    expect((service as any).zsLongJob.update).not.toHaveBeenCalled()
    expect(service.recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
    expect(service.recordActionService.recordTaskFailed).toHaveBeenCalledWith('action-1')
  })

  it('fails before recording when the default submit inventory has no uuid or apiId', async () => {
    const { service } = createService()
    ;(service.submitLongJobAction.call as jest.Mock).mockResolvedValue({
      inventory: {}
    })

    await expect(callUpload(service)).rejects.toThrow('submit did not return uuid')
    expect((service as any).zsLongJob.create).not.toHaveBeenCalled()
  })

  it('normalizes invalid polled jobResult into an Error and marks the recorded job failed', async () => {
    const { service } = createService()
    ;(service.queryLongJobAction.call as jest.Mock).mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: '{invalid-json'
        }
      ]
    })

    const error = await callUpload(service).catch(error => error)

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toContain('returned invalid jobResult')
    expect((service as any).zsLongJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        state: 'FAILED'
      }),
      { where: { longJobUuid: 'long-job-1' } }
    )
  })
})
