import { BadRequestException } from '@nestjs/common'

import { UploadJobRetryService } from './upload-job-retry.service'
import { UploadSessionPolicyRegistry } from './upload-session-policy.registry'

jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined
}))

jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: {
    stringify: jest.fn(() => 'query systemTag')
  },
  ZOp: {
    like: 'like'
  }
}))

jest.mock('@/api/zstack/CleanSoftwarePackageAction', () => ({
  CleanSoftwarePackageAction: class CleanSoftwarePackageAction {}
}))

jest.mock('@/api/zstack/CleanUpgradeSoftwarePackageAction', () => ({
  CleanUpgradeSoftwarePackageAction: class CleanUpgradeSoftwarePackageAction {}
}))

jest.mock('@/api/zstack/QueryLongJobAction', () => ({
  QueryLongJobAction: class QueryLongJobAction {}
}))

jest.mock('@/api/zstack/QueryGlobalConfigAction', () => ({
  QueryGlobalConfigAction: class QueryGlobalConfigAction {}
}))

jest.mock('@/api/zstack/SubmitLongJobAction', () => ({
  SubmitLongJobAction: class SubmitLongJobAction {}
}))

jest.mock('@/common/record-action/record-action.service', () => ({
  RecordActionService: class RecordActionService {}
}))

jest.mock('@/model/zs-long-job.model', () => ({
  ZsLongJob: class ZsLongJob {}
}))

jest.mock('@/utils', () => ({
  genUuid: () => 'generated-action-id'
}))

interface RetryPollingTestService {
  queryLongJobAction: { call: jest.Mock }
  zqlService: { call: jest.Mock }
  sleep: jest.Mock
  pollUploadLongJobResult(
    longJobUuid: string,
    sessionId: string,
    timeoutMs: number,
    uploadType: 'storagePackage' | 'migrationServicePackage',
    actionId: string
  ): Promise<Record<string, unknown>>
}

const createRetryPollingService = (): RetryPollingTestService => {
  type Dependencies = ConstructorParameters<typeof UploadJobRetryService>
  return new UploadJobRetryService(
    {} as Dependencies[0],
    {} as Dependencies[1],
    {} as Dependencies[2]
  ) as unknown as RetryPollingTestService
}

describe('UploadJobRetryService', () => {
  const createRecordActionService = () => ({
    recordActionStart: jest.fn().mockResolvedValue(undefined),
    recordTaskStart: jest.fn().mockResolvedValue(undefined),
    recordActionFailed: jest.fn().mockResolvedValue(undefined),
    recordTaskFailed: jest.fn().mockResolvedValue(undefined)
  })

  it('queries the software package idle timeout once with retry session context', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    service.queryGlobalConfigAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [{ value: '60' }]
      })
    }

    await expect(
      service.resolveRetryPollTimeoutMs(
        {
          sessionId: 'session-1',
          uploadType: 'storagePackage',
          hash: 'hash-1',
          longJobUuid: 'old-job',
          status: 'RETRY_WAITING',
          offset: 0,
          resumable: true
        },
        'generated-action-id'
      )
    ).resolves.toBe(48_000)
    expect(service.queryGlobalConfigAction.call).toHaveBeenCalledTimes(1)
    expect(service.queryGlobalConfigAction.call).toHaveBeenCalledWith(
      {
        conditions: [
          { key: 'category', op: 'eq', value: 'softwarePackage' },
          { key: 'name', op: 'eq', value: 'upload.max.idle.duration.in.seconds' }
        ]
      },
      { sessionId: 'session-1', actionId: 'generated-action-id' },
      false
    )
  })

  it('falls back to a 48 second retry poll timeout when global config query fails', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    service.queryGlobalConfigAction = {
      call: jest.fn().mockRejectedValue(new Error('global-config-unavailable'))
    }
    service.logger = {
      warnJson: jest.fn()
    }

    await expect(
      service.resolveRetryPollTimeoutMs(
        {
          sessionId: 'session-1',
          uploadType: 'migrationServicePackage',
          hash: 'hash-1',
          longJobUuid: 'old-job',
          status: 'RETRY_WAITING',
          offset: 0,
          resumable: true
        },
        'generated-action-id'
      )
    ).resolves.toBe(48_000)
    expect(service.logger.warnJson).toHaveBeenCalledWith(
      expect.objectContaining({
        stage: 'retry-job-poll-timeout-config-fallback',
        errorReason: 'global-config-unavailable'
      })
    )
  })

  it('does not recreate platform service package jobs through the common retry service', async () => {
    const submitLongJobAction = {
      call: jest.fn()
    }
    const recordActionService = createRecordActionService()
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      {} as any
    )
    const policyRegistry = new UploadSessionPolicyRegistry()
    policyRegistry.register({
      uploadType: 'platformServicePackage',
      recovery: 'disabled',
      failedLongJobHandling: 'terminal',
      recreateJobRejectedMessage:
        'Platform service package upload retry cannot reuse common software package retry'
    })
    Object.assign(service as any, {
      uploadSessionPolicyRegistry: policyRegistry,
      queryGlobalConfigAction: {
        call: jest.fn()
      }
    })

    await expect(
      service.recreateUploadJob({
        sessionId: 'session-1',
        userUuid: 'user-1',
        uploadType: 'platformServicePackage',
        hash: 'hash-1',
        longJobUuid: 'old-job',
        jobName: 'APIUploadPlatformServicePackageMsg',
        jobData: '{"hash":"hash-1","url":"upload://zcenter.qcow2"}',
        actionName: '上传平台服务包',
        resourceType: 'PlatformService',
        status: 'RETRY_WAITING',
        offset: 0,
        resumable: true
      }, jest.fn().mockResolvedValue(undefined))
    ).rejects.toThrow(
      'Platform service package upload retry cannot reuse common software package retry'
    )

    expect(submitLongJobAction.call).not.toHaveBeenCalled()
    expect(recordActionService.recordActionStart).not.toHaveBeenCalled()
    expect(recordActionService.recordTaskStart).not.toHaveBeenCalled()
    expect((service as any).queryGlobalConfigAction.call).not.toHaveBeenCalled()
  })

  it('stops polling a recreated upload long job after the supplied timeout', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    Object.defineProperty(service, 'retryPollIntervalMs', {
      get: () => 0
    })
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({ inventories: [] })
    }
    const dateNow = jest
      .spyOn(Date, 'now')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValue(51)

    try {
      await expect(
        service.pollUploadLongJobResult('api-1', 'session-1', 50, 'storagePackage', 'action-1')
      ).rejects.toThrow('timeout 50ms')
      expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
    } finally {
      dateNow.mockRestore()
    }
  })

  it('keeps image retry polling on its legacy unbounded schedule', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    Object.defineProperty(service, 'retryPollIntervalMs', {
      get: () => 25
    })
    service.sleep = jest.fn().mockResolvedValue(undefined)
    service.queryLongJobAction = {
      call: jest
        .fn()
        .mockResolvedValueOnce({
          inventories: [{ uuid: 'real-long-job', state: 'Running' }]
        })
        .mockResolvedValueOnce({
          inventories: [
            {
              uuid: 'real-long-job',
              state: 'Running',
              jobResult: JSON.stringify({
                inventory: {
                  imageUuid: 'image-1',
                  imageUploadUrl: 'http://example.com/image-upload'
                }
              })
            }
          ]
        })
    }

    await expect(
      service.pollUploadLongJobResult('api-image', 'session-1', undefined, 'image', 'action-image')
    ).resolves.toMatchObject({
      realUuid: 'real-long-job',
      inventory: {
        imageUuid: 'image-1',
        imageUploadUrl: 'http://example.com/image-upload'
      }
    })
    expect(service.sleep).toHaveBeenCalledWith(25)
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
  })

  it('keeps the legacy image handling for a non-empty invalid jobResult', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'real-long-job',
            state: 'Running',
            jobResult: '{invalid-json'
          }
        ]
      })
    }

    await expect(
      service.pollUploadLongJobResult('api-image', 'session-1', undefined, 'image', 'action-image')
    ).resolves.toEqual({ realUuid: 'real-long-job' })
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
  })

  it('accepts an uppercase succeeded package target observed exactly at the deadline', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'real-long-job',
            state: 'SUCCEEDED',
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'software-package-1',
                softwarePackageUploadUrl: 'http://example.com/package-upload'
              }
            })
          }
        ]
      })
    }
    const dateNow = jest.spyOn(Date, 'now').mockReturnValueOnce(0).mockReturnValue(50)

    try {
      await expect(
        service.pollUploadLongJobResult('api-1', 'session-1', 50, 'storagePackage', 'action-1')
      ).resolves.toMatchObject({
        realUuid: 'real-long-job',
        artifactUuid: 'software-package-1',
        uploadUrl: 'http://example.com/package-upload'
      })
    } finally {
      dateNow.mockRestore()
    }
  })

  it('rejects a complete package target observed after the deadline', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'real-long-job',
            state: 'Succeeded',
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'software-package-1',
                softwarePackageUploadUrl: 'http://example.com/package-upload'
              }
            })
          }
        ]
      })
    }
    const dateNow = jest.spyOn(Date, 'now').mockReturnValueOnce(0).mockReturnValue(51)

    try {
      await expect(
        service.pollUploadLongJobResult('api-1', 'session-1', 50, 'storagePackage', 'action-1')
      ).rejects.toThrow('timeout 50ms')
    } finally {
      dateNow.mockRestore()
    }
  })

  it('checks the package deadline before handling a terminal response', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [{ uuid: 'real-long-job', state: 'Failed' }]
      })
    }
    const dateNow = jest.spyOn(Date, 'now').mockReturnValueOnce(0).mockReturnValue(51)

    try {
      await expect(
        service.pollUploadLongJobResult('api-1', 'session-1', 50, 'storagePackage', 'action-1')
      ).rejects.toThrow('timeout 50ms')
    } finally {
      dateNow.mockRestore()
    }
  })

  describe.each(['storagePackage', 'migrationServicePackage'] as const)(
    '%s Waiting target polling',
    uploadType => {
      it.each([
        undefined,
        JSON.stringify({
          inventory: {
            uuid: 'waiting-package',
            uploadUrl: 'http://example.com/waiting'
          }
        })
      ])('waits for Running even with a Waiting result (%s)', async jobResult => {
        const service = createRetryPollingService()
        Object.defineProperty(service, 'retryPollIntervalMs', { get: () => 0 })
        service.queryLongJobAction = {
          call: jest
            .fn()
            .mockResolvedValueOnce({
              inventories: [{ uuid: 'real-long-job', state: 'WAITING', jobResult }]
            })
            .mockResolvedValueOnce({
              inventories: [
                {
                  uuid: 'real-long-job',
                  state: 'Running',
                  jobResult: JSON.stringify({
                    inventory: {
                      uuid: 'running-package',
                      uploadUrl: 'http://example.com/running'
                    }
                  })
                }
              ]
            })
        }

        await expect(
          service.pollUploadLongJobResult('api-1', 'session-1', 48_000, uploadType, 'action-1')
        ).resolves.toMatchObject({
          artifactUuid: 'running-package',
          uploadUrl: 'http://example.com/running'
        })
        expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
      })

      it('times out persistent Waiting without resetting the deadline', async () => {
        const service = createRetryPollingService()
        let now = 100
        const dateNow = jest.spyOn(Date, 'now').mockImplementation(() => now)
        Object.defineProperty(service, 'retryPollIntervalMs', { get: () => 30 })
        service.sleep = jest.fn().mockImplementation(async (ms: number) => {
          now += ms
        })
        service.queryLongJobAction = {
          call: jest.fn().mockResolvedValue({
            inventories: [{ uuid: 'real-long-job', state: 'Waiting' }]
          })
        }

        try {
          await expect(
            service.pollUploadLongJobResult('api-1', 'session-1', 50, uploadType, 'action-1')
          ).rejects.toThrow('polling timed out in state Waiting')
          expect(now).toBe(150)
          expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
          expect(service.sleep.mock.calls).toEqual([[30], [20]])
        } finally {
          dateNow.mockRestore()
        }
      })

      it.each(['Failed', 'Canceled'])('fails promptly when Waiting becomes %s', async state => {
        const service = createRetryPollingService()
        Object.defineProperty(service, 'retryPollIntervalMs', { get: () => 0 })
        service.queryLongJobAction = {
          call: jest
            .fn()
            .mockResolvedValueOnce({ inventories: [{ state: 'Waiting' }] })
            .mockResolvedValueOnce({ inventories: [{ state }] })
        }

        await expect(
          service.pollUploadLongJobResult('api-1', 'session-1', 48_000, uploadType, 'action-1')
        ).rejects.toThrow(`state: ${state}`)
        expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
      })

      it.each([
        [undefined, 'finished without jobResult'],
        [JSON.stringify({ inventory: { uuid: 'package-1' } }), 'missing upload target']
      ])('fails an incomplete Succeeded result after Waiting (%s)', async (jobResult, message) => {
        const service = createRetryPollingService()
        Object.defineProperty(service, 'retryPollIntervalMs', { get: () => 0 })
        service.zqlService = { call: jest.fn().mockResolvedValue({ results: [] }) }
        service.queryLongJobAction = {
          call: jest
            .fn()
            .mockResolvedValueOnce({ inventories: [{ state: 'Waiting' }] })
            .mockResolvedValueOnce({ inventories: [{ state: 'Succeeded', jobResult }] })
        }

        await expect(
          service.pollUploadLongJobResult('api-1', 'session-1', 48_000, uploadType, 'action-1')
        ).rejects.toThrow(message)
        expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
      })
    }
  )

  it.each(['Failed', 'Canceled', 'Canceling', 'Suspended', 'Unknown'])(
    'does not let a package job in state %s succeed from a residual complete target',
    async state => {
      const service = createRetryPollingService()
      service.queryLongJobAction = {
        call: jest.fn().mockResolvedValue({
          inventories: [
            {
              uuid: 'real-long-job',
              state,
              jobResult: JSON.stringify({
                inventory: {
                  uuid: 'software-package-1',
                  softwarePackageUploadUrl: 'http://example.com/package-upload'
                }
              })
            }
          ]
        })
      }

      await expect(
        service.pollUploadLongJobResult('api-1', 'session-1', 50, 'storagePackage', 'action-1')
      ).rejects.toThrow(`state: ${state}`)
      expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
    }
  )

  it('truncates the final poll sleep to the remaining deadline', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({ inventories: [] })
    }
    service.sleep = jest.fn().mockResolvedValue(undefined)
    const dateNow = jest
      .spyOn(Date, 'now')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(40)
      .mockReturnValueOnce(40)
      .mockReturnValue(50)

    try {
      await expect(
        service.pollUploadLongJobResult('api-1', 'session-1', 50, 'storagePackage', 'action-1')
      ).rejects.toThrow('timeout 50ms')
      expect(service.sleep).toHaveBeenCalledWith(10)
      expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
    } finally {
      dateNow.mockRestore()
    }
  })

  it('keeps polling when the recreated package LongJob is temporarily missing', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    Object.defineProperty(service, 'retryPollIntervalMs', {
      get: () => 0
    })
    service.queryLongJobAction = {
      call: jest
        .fn()
        .mockResolvedValueOnce({ inventories: [] })
        .mockResolvedValueOnce({
          inventories: [
            {
              uuid: 'real-long-job',
              state: 'Running',
              jobResult: JSON.stringify({
                inventory: {
                  uuid: 'software-package-1',
                  softwarePackageUploadUrl: 'http://example.com/package-upload'
                }
              })
            }
          ]
        })
    }

    await expect(
      service.pollUploadLongJobResult('api-1', 'session-1', 48_000, 'storagePackage', 'action-1')
    ).resolves.toMatchObject({
      realUuid: 'real-long-job',
      artifactUuid: 'software-package-1',
      uploadUrl: 'http://example.com/package-upload'
    })
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
  })

  it('fails an invalid recreated package jobResult without polling again', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'real-long-job',
            state: 'Running',
            jobResult: '{invalid-json'
          }
        ]
      })
    }

    await expect(
      service.pollUploadLongJobResult(
        'api-1',
        'session-1',
        48_000,
        'migrationServicePackage',
        'action-1'
      )
    ).rejects.toThrow('invalid jobResult')
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
  })

  it('propagates a package target ZQL failure without polling again', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'real-long-job',
            state: 'Running',
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'software-package-1'
              }
            })
          }
        ]
      })
    }
    service.zqlService = {
      call: jest.fn().mockRejectedValue(new Error('zql unavailable'))
    }

    await expect(
      service.pollUploadLongJobResult('api-1', 'session-1', 48_000, 'storagePackage', 'action-1')
    ).rejects.toThrow('zql unavailable')
    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
  })

  it('recreates an upload long job and records it for the task list', async () => {
    const submitLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          uuid: 'new-long-job',
          jobResult: JSON.stringify({
            inventory: {
              backupStorageRefs: [
                {
                  imageUuid: 'new-image',
                  installPath: 'http://example.com/new-upload'
                }
              ]
            }
          })
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    ) as any
    service.queryGlobalConfigAction = {
      call: jest.fn().mockResolvedValue({ inventories: [{ value: '60' }] })
    }

    const result = await service.recreateUploadJob({
      sessionId: 'session-1',
      userUuid: 'user-1',
      uploadType: 'image',
      hash: 'hash-1',
      longJobUuid: 'old-job',
      jobName: 'APIAddImageMsg',
      jobData: '{"hash":"hash-1","url":"upload://hash-1"}',
      actionName: 'AddImage',
      resourceType: 'Image',
      status: 'RETRY_WAITING',
      offset: 0,
      resumable: true
    }, jest.fn().mockResolvedValue(undefined))

    expect(recordActionService.recordActionStart).toHaveBeenCalledWith(
      '{"hash":"hash-1","url":"upload://hash-1"}',
      expect.any(String),
      'AddImage',
      expect.objectContaining({
        req: expect.objectContaining({
          headers: expect.objectContaining({
            'x-session-id': 'session-1'
          })
        })
      })
    )
    expect(recordActionService.recordTaskStart).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String)
    )
    expect(submitLongJobAction.call).toHaveBeenCalledWith(
      {
        jobName: 'APIAddImageMsg',
        jobData: '{"hash":"hash-1","url":"upload://hash-1"}',
        systemTags: ['uploadImage::hash-1']
      },
      expect.objectContaining({
        sessionId: 'session-1',
        taskId: expect.any(String),
        actionId: expect.any(String)
      }),
      true
    )
    expect(service.queryGlobalConfigAction.call).not.toHaveBeenCalled()
    expect(zsLongJobModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        longJobUuid: 'new-long-job',
        clientJobUuid: expect.any(String),
        jobName: 'APIAddImageMsg',
        resourceType: 'Image',
        data: '{"hash":"hash-1","url":"upload://hash-1"}',
        progress: 0,
        state: 'RUNNING',
        userId: 'user-1'
      })
    )
    expect(result).toEqual({
      longJobUuid: 'new-long-job',
      artifactUuid: 'new-image',
      uploadUrl: 'http://example.com/new-upload'
    })
  })

  it('polls image long job result when retry submit response is incomplete', async () => {
    const submitLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          apiId: 'api-1',
          uuid: 'submitted-long-job'
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    ) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'submitted-long-job',
            state: 'Running',
            jobResult: JSON.stringify({
              inventory: {
                backupStorageRefs: [
                  {
                    imageUuid: 'new-image',
                    installPath: 'http://example.com/new-upload'
                  }
                ]
              }
            })
          }
        ]
      })
    }

    const result = await service.recreateUploadJob({
      sessionId: 'session-1',
      userUuid: 'user-1',
      uploadType: 'image',
      hash: 'hash-1',
      longJobUuid: 'old-job',
      jobName: 'APIAddImageMsg',
      jobData: '{"hash":"hash-1","url":"upload://hash-1"}',
      actionName: 'AddImage',
      resourceType: 'Image',
      status: 'RETRY_WAITING',
      offset: 0,
      resumable: true
    }, jest.fn().mockResolvedValue(undefined))

    expect(service.queryLongJobAction.call).toHaveBeenCalledWith(
      { conditions: [{ key: 'uuid', value: 'submitted-long-job' }] },
      { sessionId: 'session-1' },
      false
    )
    expect(zsLongJobModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        longJobUuid: 'submitted-long-job',
        jobName: 'APIAddImageMsg',
        resourceType: 'Image'
      })
    )
    expect(result).toEqual({
      longJobUuid: 'submitted-long-job',
      artifactUuid: 'new-image',
      uploadUrl: 'http://example.com/new-upload'
    })
  })

  it('does not apply package target-readiness polling to an incomplete image jobResult', async () => {
    const submitLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          apiId: 'api-1',
          uuid: 'submitted-long-job'
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    ) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'submitted-long-job',
            state: 'Running',
            jobResult: JSON.stringify({
              inventory: {
                imageUuid: 'new-image'
              }
            })
          }
        ]
      })
    }

    await expect(
      service.recreateUploadJob({
        sessionId: 'session-1',
        userUuid: 'user-1',
        uploadType: 'image',
        hash: 'hash-1',
        longJobUuid: 'old-job',
        jobName: 'APIAddImageMsg',
        jobData: '{"hash":"hash-1","url":"upload://hash-1"}',
        actionName: 'AddImage',
        resourceType: 'Image',
        status: 'RETRY_WAITING',
        offset: 0,
        resumable: true
      }, jest.fn().mockResolvedValue(undefined))
    ).rejects.toThrow('did not return upload target')

    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(1)
    expect(zsLongJobModel.create).toHaveBeenCalledTimes(1)
    expect(recordActionService.recordActionFailed).not.toHaveBeenCalled()
    expect(recordActionService.recordTaskFailed).not.toHaveBeenCalled()
  })

  it('polls package long job result when retry submit response is incomplete', async () => {
    const submitLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          apiId: 'api-1',
          uuid: 'submitted-long-job'
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    ) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'submitted-long-job',
            state: 'Running',
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'software-package-1',
                softwarePackageUploadUrl: 'http://example.com/package-upload'
              }
            })
          }
        ]
      })
    }

    const result = await service.recreateUploadJob({
      sessionId: 'session-1',
      userUuid: 'user-1',
      uploadType: 'migrationServicePackage',
      hash: 'hash-1',
      longJobUuid: 'old-job',
      jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
      jobData: '{"hash":"hash-1","url":"upload://package.tar.gz"}',
      actionName: 'UploadMigrationServicePackage',
      resourceType: 'MigrationService',
      status: 'RETRY_WAITING',
      offset: 0,
      resumable: true
    }, jest.fn().mockResolvedValue(undefined))

    expect(service.queryLongJobAction.call).toHaveBeenCalledWith(
      { conditions: [{ key: 'uuid', value: 'submitted-long-job' }] },
      { sessionId: 'session-1' },
      false
    )
    expect(zsLongJobModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        longJobUuid: 'submitted-long-job',
        jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
        resourceType: 'MigrationService'
      })
    )
    expect(result).toEqual({
      longJobUuid: 'submitted-long-job',
      artifactUuid: 'software-package-1',
      uploadUrl: 'http://example.com/package-upload'
    })
  })

  it('keeps polling while an uppercase running recreated package target is incomplete', async () => {
    const submitLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          apiId: 'api-1',
          uuid: 'submitted-long-job'
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    ) as any
    Object.defineProperty(service, 'retryPollIntervalMs', {
      get: () => 0
    })
    service.queryLongJobAction = {
      call: jest
        .fn()
        .mockResolvedValueOnce({
          inventories: [
            {
              uuid: 'submitted-long-job',
              state: 'RUNNING',
              jobResult: JSON.stringify({
                inventory: {
                  uuid: 'software-package-1'
                }
              })
            }
          ]
        })
        .mockResolvedValueOnce({
          inventories: [
            {
              uuid: 'submitted-long-job',
              state: 'Running',
              jobResult: JSON.stringify({
                inventory: {
                  uuid: 'software-package-1',
                  softwarePackageUploadUrl: 'http://example.com/package-upload'
                }
              })
            }
          ]
        })
    }

    const result = await service.recreateUploadJob({
      sessionId: 'session-1',
      userUuid: 'user-1',
      uploadType: 'migrationServicePackage',
      hash: 'hash-1',
      longJobUuid: 'old-job',
      jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
      jobData: '{"hash":"hash-1","url":"upload://package.tar.gz"}',
      actionName: 'UploadMigrationServicePackage',
      resourceType: 'MigrationService',
      status: 'RETRY_WAITING',
      offset: 0,
      resumable: true
    }, jest.fn().mockResolvedValue(undefined))

    expect(service.queryLongJobAction.call).toHaveBeenCalledTimes(2)
    expect(result).toEqual({
      longJobUuid: 'submitted-long-job',
      artifactUuid: 'software-package-1',
      uploadUrl: 'http://example.com/package-upload'
    })
  })

  it('resolves package upload target from system tag when recreated job result misses upload url', async () => {
    const submitLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          apiId: 'api-1',
          uuid: 'submitted-long-job'
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    ) as any
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'submitted-long-job',
            state: 'Running',
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'software-package-1',
                installPath: '/zmigrate/package/ZMigrate-12.tar.gz'
              }
            })
          }
        ]
      })
    }
    service.zqlService = {
      call: jest.fn().mockResolvedValue({
        results: [
          {
            inventories: [
              {
                tag: 'uploadUrl::http://example.com/package-upload'
              }
            ]
          }
        ]
      })
    }

    const result = await service.recreateUploadJob({
      sessionId: 'session-1',
      userUuid: 'user-1',
      uploadType: 'migrationServicePackage',
      hash: 'hash-1',
      longJobUuid: 'old-job',
      jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
      jobData: '{"hash":"hash-1","url":"upload://package.tar.gz"}',
      actionName: 'UploadMigrationServicePackage',
      resourceType: 'MigrationService',
      status: 'RETRY_WAITING',
      offset: 0,
      resumable: true
    }, jest.fn().mockResolvedValue(undefined))

    expect(service.zqlService.call).toHaveBeenCalledWith(
      expect.stringContaining('systemTag'),
      expect.objectContaining({
        sessionId: 'session-1',
        actionId: expect.any(String)
      })
    )
    expect(zsLongJobModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        longJobUuid: 'submitted-long-job',
        resourceType: 'MigrationService'
      })
    )
    expect(result).toEqual({
      longJobUuid: 'submitted-long-job',
      artifactUuid: 'software-package-1',
      uploadUrl: 'http://example.com/package-upload'
    })
  })

  it('cleans previous migration package artifact before recreating upload job', async () => {
    const callOrder: string[] = []
    const submitLongJobAction = {
      call: jest.fn().mockImplementation(async () => {
        callOrder.push('submit')
        return {
          inventory: {
            uuid: 'new-long-job',
            jobResult: JSON.stringify({
              inventory: {
                softwarePackageUuid: 'new-software-package',
                softwarePackageUploadUrl: 'http://example.com/package-upload'
              }
            })
          }
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const cleanSoftwarePackageAction = {
      call: jest.fn().mockImplementation(async () => {
        callOrder.push('clean')
      })
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    ) as any
    service.cleanSoftwarePackageAction = cleanSoftwarePackageAction
    service.queryGlobalConfigAction = {
      call: jest.fn().mockImplementation(async () => {
        callOrder.push('config')
        return { inventories: [{ value: '60' }] }
      })
    }

    await service.recreateUploadJob({
      sessionId: 'session-1',
      userUuid: 'user-1',
      uploadType: 'migrationServicePackage',
      hash: 'hash-1',
      longJobUuid: 'old-job',
      artifactUuid: 'old-software-package',
      jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
      jobData: '{"hash":"hash-1","url":"upload://package.tar.gz"}',
      actionName: 'UploadMigrationServicePackage',
      resourceType: 'MigrationService',
      status: 'RETRY_WAITING',
      offset: 0,
      resumable: true
    }, jest.fn().mockResolvedValue(undefined))

    expect(callOrder).toEqual(['config', 'clean', 'submit'])
    expect(cleanSoftwarePackageAction.call).toHaveBeenCalledWith(
      { uuid: 'old-software-package' },
      expect.objectContaining({
        sessionId: 'session-1',
        taskId: expect.any(String),
        actionId: expect.any(String)
      }),
      true
    )
  })

  it('continues migration package retry when the previous artifact was already removed', async () => {
    const callOrder: string[] = []
    const submitLongJobAction = {
      call: jest.fn().mockImplementation(async () => {
        callOrder.push('submit')
        return {
          inventory: {
            uuid: 'new-long-job',
            jobResult: JSON.stringify({
              inventory: {
                softwarePackageUuid: 'new-software-package',
                softwarePackageUploadUrl: 'http://example.com/package-upload'
              }
            })
          }
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const cleanSoftwarePackageAction = {
      call: jest.fn().mockImplementation(async () => {
        callOrder.push('clean')
        throw {
          code: 'SYS.1003',
          details: 'SoftwarePackageVO old-software-package not found'
        }
      })
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    ) as any
    service.cleanSoftwarePackageAction = cleanSoftwarePackageAction

    const result = await service.recreateUploadJob({
      sessionId: 'session-1',
      userUuid: 'user-1',
      uploadType: 'migrationServicePackage',
      hash: 'hash-1',
      longJobUuid: 'old-job',
      artifactUuid: 'old-software-package',
      jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
      jobData: '{"hash":"hash-1","url":"upload://package.tar.gz"}',
      actionName: 'UploadMigrationServicePackage',
      resourceType: 'MigrationService',
      status: 'RETRY_WAITING',
      offset: 0,
      resumable: true
    }, jest.fn().mockResolvedValue(undefined))

    expect(callOrder).toEqual(['clean', 'submit'])
    expect(result).toEqual({
      longJobUuid: 'new-long-job',
      artifactUuid: 'new-software-package',
      uploadUrl: 'http://example.com/package-upload'
    })
    expect(recordActionService.recordActionFailed).not.toHaveBeenCalled()
    expect(recordActionService.recordTaskFailed).not.toHaveBeenCalled()
  })

  it('polls storage package target without cleaning the previous artifact', async () => {
    const submitLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          apiId: 'api-1',
          uuid: 'submitted-long-job'
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const cleanSoftwarePackageAction = {
      call: jest.fn().mockResolvedValue(undefined)
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    ) as any
    service.cleanSoftwarePackageAction = cleanSoftwarePackageAction
    service.queryLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'submitted-long-job',
            state: 'Running',
            jobResult: JSON.stringify({
              inventory: {
                uuid: 'new-storage-package',
                softwarePackageUploadUrl: 'http://example.com/package-upload'
              }
            })
          }
        ]
      })
    }

    const result = await service.recreateUploadJob({
      sessionId: 'session-1',
      userUuid: 'user-1',
      uploadType: 'storagePackage',
      hash: 'hash-1',
      longJobUuid: 'old-job',
      artifactUuid: 'old-storage-package',
      jobName: 'APIUploadSoftwarePackageMsg',
      jobData: '{"hash":"hash-1","url":"upload://package.tar.gz"}',
      actionName: 'UploadStoragePackage',
      resourceType: 'ThirdPartyStorage',
      status: 'RETRY_WAITING',
      offset: 0,
      resumable: true
    }, jest.fn().mockResolvedValue(undefined))

    expect(cleanSoftwarePackageAction.call).not.toHaveBeenCalled()
    expect(service.queryLongJobAction.call).toHaveBeenCalledWith(
      { conditions: [{ key: 'uuid', value: 'submitted-long-job' }] },
      { sessionId: 'session-1' },
      false
    )
    expect(result).toEqual({
      longJobUuid: 'submitted-long-job',
      artifactUuid: 'new-storage-package',
      uploadUrl: 'http://example.com/package-upload'
    })
  })

  it('defaults migration package retry records to MigrationService resource type', async () => {
    const submitLongJobAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          uuid: 'new-long-job',
          jobResult: JSON.stringify({
            inventory: {
              softwarePackageUuid: 'software-package-1',
              softwarePackageUploadUrl: 'http://example.com/package-upload'
            }
          })
        }
      })
    }
    const recordActionService = createRecordActionService()
    const zsLongJobModel = {
      create: jest.fn().mockResolvedValue(undefined)
    }
    const service = new UploadJobRetryService(
      submitLongJobAction as any,
      recordActionService as any,
      zsLongJobModel as any
    )

    await service.recreateUploadJob({
      sessionId: 'session-1',
      userUuid: 'user-1',
      uploadType: 'migrationServicePackage',
      hash: 'hash-1',
      longJobUuid: 'old-job',
      jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
      jobData: '{"hash":"hash-1","url":"upload://package.tar.gz"}',
      actionName: 'UploadMigrationServicePackage',
      status: 'RETRY_WAITING',
      offset: 0,
      resumable: true
    }, jest.fn().mockResolvedValue(undefined))

    expect(zsLongJobModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        longJobUuid: 'new-long-job',
        jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
        resourceType: 'MigrationService'
      })
    )
  })

  it('refuses to recreate an upload job without the original payload', async () => {
    const service = new UploadJobRetryService({} as any, {} as any, {} as any)

    await expect(
      service.recreateUploadJob({
        sessionId: 'session-1',
        uploadType: 'image',
        hash: 'hash-1',
        longJobUuid: 'old-job',
        status: 'RETRY_WAITING',
        offset: 0,
        resumable: true
      }, jest.fn().mockResolvedValue(undefined))
    ).rejects.toBeInstanceOf(BadRequestException)
  })
})
