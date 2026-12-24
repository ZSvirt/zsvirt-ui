jest.mock('@/base/action-service', () => ({
  ActionService: class ActionService {
    getSessionId() {
      return 'session-1'
    }
  }
}))

jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/api/zstack/QueryLongJobAction', () => ({
  QueryLongJobAction: class QueryLongJobAction {}
}))

jest.mock('@/api/zstack/QueryGlobalConfigAction', () => ({
  QueryGlobalConfigAction: class QueryGlobalConfigAction {}
}))

jest.mock('@/api/zstack/UploadPlatformServicePackageAction', () => ({
  UploadPlatformServicePackageAction: class UploadPlatformServicePackageAction {}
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

jest.mock('@/upload-session/upload-session.service', () => ({
  UploadSessionService: class UploadSessionService {}
}))

import { PlatformServiceUploadLongJobService } from '../action/upload/platform-service-upload-long-job.service'
import { UploadPlatformServicePackageService } from '../action/upload/upload-platform-service-package'
import { UploadPlatformServicePackageExecutor } from '../action/upload/upload-platform-service-package.executor'
import {
  resolvePlatformServiceUploadArtifactUuid,
  toPlatformServiceUploadError,
  toPlatformServiceUploadNotificationError
} from '../action/upload/upload-platform-service-package.mapper'
import type { UploadPlatformServicePackageInput } from '../action/upload/upload-platform-service-package.model'

const localInput: UploadPlatformServicePackageInput = {
  payload: {
    serviceType: 'ZCenter',
    packageName: 'zcenter-service.qcow2',
    fileName: 'zcenter-service.qcow2',
    fileSize: 1024,
    url: 'upload://zcenter-service.qcow2',
    hash: 'hash-1'
  },
  action: {
    actionId: 'action-1',
    name: '上传平台服务包',
    total: 1
  }
}

function createLongJobService() {
  const uploadPackageAction = {
    call: jest.fn()
  }
  const uploadSessionService = {
    register: jest.fn().mockResolvedValue(undefined)
  }
  const executor = new UploadPlatformServicePackageExecutor()
  Object.assign(executor as unknown as Record<string, unknown>, {
    uploadPackageAction,
    uploadSessionService
  })

  const service = new PlatformServiceUploadLongJobService()
  const recordActionService = {
    recordActionStart: jest.fn().mockResolvedValue(undefined),
    recordTaskStart: jest.fn().mockResolvedValue(undefined),
    recordActionFailed: jest.fn().mockResolvedValue(undefined),
    recordTaskFailed: jest.fn().mockResolvedValue(undefined)
  }
  const zsLongJob = {
    create: jest.fn().mockResolvedValue(undefined),
    update: jest.fn().mockResolvedValue(undefined)
  }
  const queryLongJobAction = {
    call: jest.fn()
  }
  const queryGlobalConfigAction = {
    call: jest.fn()
  }
  const zqlService = {
    call: jest.fn()
  }
  const pubSubService = {
    response: jest.fn()
  }

  Object.assign(service as unknown as Record<string, unknown>, {
    executor,
    recordActionService,
    zsLongJob,
    _zsSession: {
      findOne: jest.fn().mockResolvedValue({
        userId: 'user-1'
      })
    },
    _context: {
      req: {
        headers: {
          'x-session-id': 'session-1'
        }
      }
    },
    queryLongJobAction,
    queryGlobalConfigAction,
    zqlService,
    pubSubService
  })

  return {
    executor,
    pubSubService,
    queryLongJobAction,
    queryGlobalConfigAction,
    recordActionService,
    service,
    uploadPackageAction,
    uploadSessionService,
    zqlService,
    zsLongJob
  }
}

describe('UploadPlatformServicePackageService', () => {
  it('only exposes GraphQL and delegates the upload lifecycle to the feature LongJob service', async () => {
    const service = new UploadPlatformServicePackageService()
    const uploadPlatformServicePackage = jest.fn().mockResolvedValue({
      actionId: 'action-1'
    })
    Object.assign(service as unknown as Record<string, unknown>, {
      longJobService: {
        uploadPlatformServicePackage
      }
    })

    await expect(service.uploadPlatformServicePackage(localInput)).resolves.toEqual({
      actionId: 'action-1'
    })
    expect(uploadPlatformServicePackage).toHaveBeenCalledTimes(1)
    expect(uploadPlatformServicePackage).toHaveBeenCalledWith(localInput, 'session-1')
  })
})

describe('PlatformServiceUploadLongJobService', () => {
  it('keeps platform-only package UUID aliases inside the platform feature', () => {
    expect(
      resolvePlatformServiceUploadArtifactUuid({
        uuid: 'long-job-uuid',
        targetResourceUuid: 'target-package-uuid',
        jobName: 'APIUploadPlatformServicePackageMsg'
      })
    ).toBe('target-package-uuid')
    expect(
      resolvePlatformServiceUploadArtifactUuid({
        packageUuid: 'package-alias-uuid'
      })
    ).toBe('package-alias-uuid')
  })

  it('runs the local upload through one platform API call and registers one UploadSession', async () => {
    const harness = createLongJobService()
    harness.uploadPackageAction.call.mockResolvedValue({
      inventory: {
        uuid: 'submitted-long-job-1',
        apiId: 'action-1'
      }
    })
    harness.queryLongJobAction.call.mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({
            targetResourceUuid: 'package-1',
            inventory: {
              uploadFileUrl: 'http://example.local/direct-upload'
            }
          })
        }
      ]
    })

    await expect(
      harness.service.uploadPlatformServicePackage(localInput, 'session-1')
    ).resolves.toMatchObject({
      actionId: 'action-1',
      longJobUuid: 'real-long-job-1',
      packageUuid: 'package-1',
      uploadFileUrl: 'http://example.local/direct-upload'
    })

    expect(harness.uploadPackageAction.call).toHaveBeenCalledTimes(1)
    expect(harness.uploadPackageAction.call).toHaveBeenCalledWith(
      {
        name: 'zcenter-service.qcow2',
        serviceType: 'ZCenter',
        artifactType: 'Qcow2',
        url: 'upload://zcenter-service.qcow2'
      },
      {
        taskId: 'action-1',
        actionId: 'action-1',
        apiId: 'action-1'
      }
    )
    expect(harness.recordActionService.recordActionStart).toHaveBeenCalledWith(
      JSON.stringify({
        name: 'zcenter-service.qcow2',
        serviceType: 'ZCenter',
        artifactType: 'Qcow2',
        url: 'upload://zcenter-service.qcow2',
        hash: 'hash-1'
      }),
      'action-1',
      '上传平台服务包'
    )
    expect(harness.recordActionService.recordTaskStart).toHaveBeenCalledWith('action-1', 'action-1')
    expect(harness.zsLongJob.create).toHaveBeenCalledWith(
      expect.objectContaining({
        clientJobUuid: 'action-1',
        jobName: 'APIUploadPlatformServicePackageMsg',
        longJobUuid: 'submitted-long-job-1',
        resourceType: 'PlatformService'
      })
    )
    expect(harness.queryLongJobAction.call).toHaveBeenCalledWith(
      {
        conditions: [{ key: 'apiId', value: 'action-1' }]
      },
      {
        sessionId: 'session-1'
      }
    )
    expect(harness.queryGlobalConfigAction.call).not.toHaveBeenCalled()
    expect(harness.uploadSessionService.register).toHaveBeenCalledTimes(1)
    expect(harness.uploadSessionService.register).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({
        artifactUuid: 'package-1',
        hash: 'hash-1',
        longJobUuid: 'real-long-job-1',
        uploadType: 'platformServicePackage',
        uploadUrl: 'http://example.local/direct-upload'
      })
    )
  })

  it('keeps platform LongJob aliases and platform system-tag lookup in the feature', async () => {
    const harness = createLongJobService()
    harness.uploadPackageAction.call.mockResolvedValue({
      longJobInventory: {
        uuid: 'submitted-long-job-1',
        apiId: 'query-long-job-1'
      }
    })
    harness.queryLongJobAction.call.mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          jobResult: JSON.stringify({
            targetResourceUuid: 'package-1',
            inventory: {}
          })
        }
      ]
    })
    harness.zqlService.call.mockResolvedValueOnce({ results: [] }).mockResolvedValueOnce({
      results: [
        {
          inventories: [
            {
              tag: 'uploadFileUrl::http://example.local/system-tag-upload'
            }
          ]
        }
      ]
    })

    await expect(
      harness.service.uploadPlatformServicePackage(localInput, 'session-1')
    ).resolves.toMatchObject({
      longJobUuid: 'real-long-job-1',
      packageUuid: 'package-1',
      uploadFileUrl: 'http://example.local/system-tag-upload'
    })
    expect(harness.queryLongJobAction.call).toHaveBeenCalledWith(
      {
        conditions: [{ key: 'apiId', value: 'query-long-job-1' }]
      },
      {
        sessionId: 'session-1'
      }
    )
    expect(harness.zqlService.call).toHaveBeenCalledTimes(2)
  })

  it('records URL imports without polling or creating an UploadSession', async () => {
    const harness = createLongJobService()
    const input: UploadPlatformServicePackageInput = {
      payload: {
        serviceType: 'ZLR',
        packageName: 'zlr-service.qcow2',
        backupStorageUuid: 'backup-storage-1',
        url: 'https://example.local/zlr-service.qcow2'
      },
      action: {
        actionId: 'action-url-1',
        name: '上传平台服务包',
        total: 1
      }
    }
    harness.uploadPackageAction.call.mockResolvedValue({
      longJobUuid: 'url-long-job-1',
      packageUuid: 'package-zlr',
      inventory: {
        uuid: 'package-zlr',
        serviceType: 'ZLR',
        status: 'Uploaded'
      }
    })

    await expect(
      harness.service.uploadPlatformServicePackage(input, 'session-1')
    ).resolves.toMatchObject({
      actionId: 'action-url-1',
      longJobUuid: 'url-long-job-1',
      packageUuid: 'package-zlr',
      platformService: {
        serviceType: 'ZLR',
        status: 'package-uploaded'
      }
    })
    expect(harness.uploadPackageAction.call).toHaveBeenCalledTimes(1)
    expect(harness.queryLongJobAction.call).not.toHaveBeenCalled()
    expect(harness.uploadSessionService.register).not.toHaveBeenCalled()
    expect(harness.zsLongJob.create).toHaveBeenCalledWith(
      expect.objectContaining({
        clientJobUuid: 'action-url-1',
        longJobUuid: 'url-long-job-1'
      })
    )
  })

  it('marks Action and Task failed without creating a LongJob when submission has no UUID', async () => {
    const harness = createLongJobService()
    harness.uploadPackageAction.call.mockResolvedValue({
      success: true
    })

    await expect(
      harness.service.uploadPlatformServicePackage(localInput, 'session-1')
    ).rejects.toThrow('Platform service package upload action did not return long job uuid')
    expect(harness.recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
    expect(harness.recordActionService.recordTaskFailed).toHaveBeenCalledWith('action-1')
    expect(harness.zsLongJob.create).not.toHaveBeenCalled()
    expect(harness.zsLongJob.update).not.toHaveBeenCalled()
    expect(harness.pubSubService.response).toHaveBeenCalledWith(
      expect.objectContaining({
        actionId: 'action-1',
        state: 'fail',
        type: 'PlatformService'
      })
    )
  })

  it('marks the recorded LongJob failed when target resolution fails', async () => {
    const harness = createLongJobService()
    harness.uploadPackageAction.call.mockResolvedValue({
      inventory: {
        uuid: 'submitted-long-job-1',
        apiId: 'action-1'
      }
    })
    harness.queryLongJobAction.call.mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          state: 'Running',
          jobResult: JSON.stringify({
            inventory: {
              uuid: 'package-1'
            }
          })
        }
      ]
    })
    harness.zqlService.call.mockResolvedValue({
      results: []
    })

    await expect(
      harness.service.uploadPlatformServicePackage(localInput, 'session-1')
    ).rejects.toThrow('Upload package long job result is missing upload target')
    expect(harness.queryLongJobAction.call).toHaveBeenCalledTimes(1)
    expect(harness.queryGlobalConfigAction.call).not.toHaveBeenCalled()
    expect(harness.zsLongJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        progress: 0,
        state: 'FAILED'
      }),
      {
        where: {
          longJobUuid: 'submitted-long-job-1'
        }
      }
    )
  })

  it('keeps UploadSession registration inside the common failure lifecycle', async () => {
    const harness = createLongJobService()
    harness.uploadPackageAction.call.mockResolvedValue({
      inventory: {
        uuid: 'submitted-long-job-1',
        apiId: 'action-1'
      }
    })
    harness.queryLongJobAction.call.mockResolvedValue({
      inventories: [
        {
          uuid: 'real-long-job-1',
          jobResult: JSON.stringify({
            targetResourceUuid: 'package-1',
            uploadFileUrl: 'http://example.local/direct-upload'
          })
        }
      ]
    })
    harness.uploadSessionService.register.mockRejectedValue(new Error('session register failed'))

    await expect(
      harness.service.uploadPlatformServicePackage(localInput, 'session-1')
    ).rejects.toThrow('session register failed')
    expect(harness.recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
    expect(harness.recordActionService.recordTaskFailed).toHaveBeenCalledWith('action-1')
    expect(harness.zsLongJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        state: 'FAILED'
      }),
      {
        where: {
          longJobUuid: 'submitted-long-job-1'
        }
      }
    )
  })

  it('keeps the historical platform upload target timeout in the feature', () => {
    const harness = createLongJobService()
    expect(
      (harness.service as unknown as { platformPollTimeoutMs: number }).platformPollTimeoutMs
    ).toBe(120_000)
  })

  it('keeps GraphQL and PubSub platform upload error precedence compatible', () => {
    const zstackError = {
      error: {
        code: 'SYS.1007',
        description: 'One or more API argument is invalid',
        details: 'no system tag matches uploadPlatformServicePackage::hash-1'
      },
      name: 'apiError'
    }

    expect(toPlatformServiceUploadError(zstackError).message).toBe(
      'no system tag matches uploadPlatformServicePackage::hash-1'
    )
    expect(toPlatformServiceUploadNotificationError(zstackError).message).toBe(
      'SYS.1007: One or more API argument is invalid'
    )
  })
})
