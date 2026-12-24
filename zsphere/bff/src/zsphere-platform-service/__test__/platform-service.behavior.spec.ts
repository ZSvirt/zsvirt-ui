jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))
jest.mock('@/api/zstack/base/query-base', () => ({
  Op: {
    eq: 'eq'
  }
}))
jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: {
    multStringify: (
      zqlObjects: Array<{
        condition: { uuid: { in: string[] } }
        fields: string[]
        tableName: string
      }>
    ) =>
      zqlObjects
        .map(({ tableName, fields, condition }) => {
          const uuids = condition.uuid.in
          return `query ${tableName}.${fields.join(',')} where uuid in ('${uuids.join("','")}')`
        })
        .join(';')
  },
  ZOp: {
    in: 'in'
  }
}))
jest.mock('@/api/zstack/GetPlatformServiceInstancesAction', () => ({
  GetPlatformServiceInstancesAction: class GetPlatformServiceInstancesAction {}
}))
jest.mock('@/api/zstack/GetPlatformServiceVmInstancesAction', () => ({
  GetPlatformServiceVmInstancesAction: class GetPlatformServiceVmInstancesAction {}
}))
jest.mock('@/api/zstack/GetZlrUninstallPrecheckAction', () => ({
  GetZlrUninstallPrecheckAction: class GetZlrUninstallPrecheckAction {}
}))
jest.mock('@/api/zstack/QueryPlatformServicePackageAction', () => ({
  QueryPlatformServicePackageAction: class QueryPlatformServicePackageAction {}
}))
jest.mock('@/api/zstack/UploadPlatformServicePackageAction', () => ({
  UploadPlatformServicePackageAction: class UploadPlatformServicePackageAction {}
}))
jest.mock('@/upload-session/upload-session.service', () => ({
  UploadSessionService: class UploadSessionService {}
}))

import { UploadPlatformServicePackageExecutor } from '../action/upload/upload-platform-service-package.executor'
import type { PlatformServiceUploadResult } from '../action/upload/upload-platform-service-package.mapper'
import type { UploadPlatformServicePackagePayload } from '../action/upload/upload-platform-service-package.model'
import type { PlatformServiceCard, PlatformServiceVmInstance } from '../platform-service.model'
import { PlatformServiceQueryService } from '../query/platform-service-query.service'
import { PlatformServiceVmInstanceQueryService } from '../query/platform-service-vm-instance-query.service'

interface PlatformServiceBehaviorHarness {
  getPackageStorageContext(packageUuid: string): Promise<{
    backupStorageFsid?: string
  } | null>
  getVmInstances(instanceUuid: string, actionInfo?: unknown): Promise<PlatformServiceVmInstance[]>
  listCards(actionInfo?: unknown): Promise<PlatformServiceCard[]>
  uploadPackage(
    payload: UploadPlatformServicePackagePayload,
    actionInfo?: Record<string, string>
  ): Promise<PlatformServiceUploadResult>
}

function assignDependencies(target: object, dependencies: Record<string, unknown>): void {
  Object.assign(target, dependencies)
}

function createServiceWith(overrides: Record<string, unknown>): PlatformServiceBehaviorHarness {
  const queryService = new PlatformServiceQueryService()
  assignDependencies(queryService, {
    queryPackageAction: overrides.queryPackageAction,
    getInstancesAction: overrides.getInstancesAction
  })

  const vmQueryService = new PlatformServiceVmInstanceQueryService()
  assignDependencies(vmQueryService, {
    getVmInstancesAction: overrides.getVmInstancesAction,
    zqlService: overrides.zqlService
  })

  const uploadExecutor = new UploadPlatformServicePackageExecutor()
  assignDependencies(uploadExecutor, {
    uploadPackageAction: overrides.uploadPackageAction
  })

  return {
    getPackageStorageContext: packageUuid => queryService.getPackageStorageContext(packageUuid),
    listCards: () => queryService.listCards(),
    getVmInstances: instanceUuid => vmQueryService.getVmInstances(instanceUuid),
    uploadPackage: async (payload, actionInfo = {}) => {
      const { actionPayload } = uploadExecutor.prepare(payload)
      return await uploadExecutor.uploadUrlPackage(payload, actionPayload, actionInfo)
    }
  }
}

describe('platform service behavior', () => {
  const originalNodeEnv = process.env.NODE_ENV

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv
    jest.restoreAllMocks()
  })

  it('normalizes service type case without assigning ZCenter progress to ZLR', async () => {
    const queryPackageAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'pkg-zcenter',
            name: 'zcenter-service.qcow2',
            serviceType: 'ZCENTER',
            status: 'Uploading',
            currentStage: 'UploadFile',
            progress: 36,
            lastOpDate: '2026-07-14 15:00:00'
          }
        ]
      })
    }
    const getInstancesAction = {
      call: jest.fn().mockResolvedValue({ inventories: [] })
    }
    const service = createServiceWith({
      queryPackageAction,
      getInstancesAction
    })

    const cards = await service.listCards()
    const zcenter = cards.find(card => card.serviceType === 'ZCenter')
    const zlr = cards.find(card => card.serviceType === 'ZLR')

    expect(zcenter).toMatchObject({
      status: 'uploading',
      currentStage: 'UploadFile',
      progress: 36
    })
    expect(zlr).toMatchObject({
      status: 'not-installed'
    })
    expect(zlr?.progress).toBeUndefined()
  })

  it.each([
    ['Uploading', 'uploading'],
    ['UploadFailed', 'upload-failed'],
    ['Uploaded', 'package-uploaded']
  ])('shows a replacement package in %s state after uninstall', async (status, expectedStatus) => {
    const service = createServiceWith({
      queryPackageAction: {
        call: jest.fn().mockResolvedValue({
          inventories: [{
            uuid: 'replacement-package',
            name: 'replacement.qcow2',
            serviceType: 'ZLR',
            status,
            version: '2.0.0',
            currentStage: 'UploadFile',
            progress: 36,
            lastError: 'replacement-upload-error',
            lastOpDate: '2026-11-02 15:00:00'
          }]
        })
      },
      getInstancesAction: {
        call: jest.fn().mockResolvedValue({
          inventories: [{
            uuid: 'removed-instance',
            serviceType: 'ZLR',
            state: 'Undeployed',
            packageUuid: 'old-package',
            version: '1.0.0',
            currentStage: 'Undeploy',
            progress: 100,
            lastError: 'old-instance-error',
            deployTime: '2026-11-01 15:00:00'
          }]
        })
      }
    })

    const card = (await service.listCards()).find(card => card.serviceType === 'ZLR')

    expect(card).toMatchObject({
      status: expectedStatus,
      packageUuid: 'replacement-package',
      version: '2.0.0',
      currentStage: 'UploadFile',
      progress: 36,
      lastError: 'replacement-upload-error',
      updatedAt: '2026-11-02 15:00:00'
    })
    expect(card?.instanceUuid).toBeUndefined()
  })

  it.each([
    ['Deploying', 'deploying'],
    ['Deployed', 'deployed'],
    ['Undeploying', 'undeploying']
  ])('keeps the current %s instance visible while another package uploads', async (state, status) => {
    const service = createServiceWith({
      queryPackageAction: {
        call: jest.fn().mockResolvedValue({
          inventories: [{ uuid: 'new-package', serviceType: 'ZLR', status: 'Uploading' }]
        })
      },
      getInstancesAction: {
        call: jest.fn().mockResolvedValue({
          inventories: [{
            uuid: 'current-instance',
            serviceType: 'ZLR',
            state,
            version: '1.0.0',
            currentStage: 'InstanceOperation',
            progress: 72
          }]
        })
      }
    })

    expect((await service.listCards()).find(card => card.serviceType === 'ZLR')).toMatchObject({
      status,
      instanceUuid: 'current-instance',
      version: '1.0.0',
      currentStage: 'InstanceOperation',
      progress: 72
    })
  })

  it('queries platform service cards without action record arguments', async () => {
    const queryPackageAction = {
      call: jest.fn().mockResolvedValue({ inventories: [] })
    }
    const getInstancesAction = {
      call: jest.fn().mockResolvedValue({ inventories: [] })
    }
    const service = createServiceWith({
      queryPackageAction,
      getInstancesAction
    })

    await service.listCards({ sessionId: 'session-1' })

    expect(queryPackageAction.call).toHaveBeenCalledWith({
      conditions: [],
      sortBy: 'lastOpDate',
      sortDirection: 'desc'
    })
    expect(getInstancesAction.call).toHaveBeenCalledWith({})
  })

  it('returns default ZCenter and ZLR cards when no package or instance exists', async () => {
    const service = createServiceWith({
      queryPackageAction: {
        call: jest.fn().mockResolvedValue({ inventories: [] })
      },
      getInstancesAction: {
        call: jest.fn().mockResolvedValue({ inventories: [] })
      }
    })

    const cards = await service.listCards()

    expect(cards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          serviceType: 'ZLR',
          status: 'not-installed',
          entryPath: '/virtualization-platform-service/all-services?service=ZLR',
          overviewPath: '/virtualization-platform-service/zlr-service'
        }),
        expect.objectContaining({
          serviceType: 'ZCenter',
          status: 'not-installed',
          entryPath: '/virtualization-platform-service/all-services?service=ZCenter',
          overviewPath: '/virtualization-platform-service/zcenter-service'
        })
      ])
    )
  })

  it('gets backup storage fsid from the selected package', async () => {
    const queryPackageAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'pkg-zlr',
            name: 'zlr.qcow2',
            serviceType: 'ZLR',
            backupStorageFsid: 'ceph-fsid-1',
            status: 'Uploaded',
            version: '1.0.0'
          }
        ]
      })
    }
    const service = createServiceWith({
      queryPackageAction,
      getInstancesAction: {
        call: jest.fn().mockResolvedValue({ inventories: [] })
      }
    })

    await expect(service.getPackageStorageContext('pkg-zlr')).resolves.toEqual({
      backupStorageFsid: 'ceph-fsid-1'
    })

    expect(queryPackageAction.call).toHaveBeenCalledWith({
      conditions: [{ key: 'uuid', op: 'eq', value: 'pkg-zlr' }],
      limit: 1
    })
  })

  it('routes deployed ZLR and ZCenter services to their own overview location', async () => {
    const service = createServiceWith({
      queryPackageAction: {
        call: jest.fn().mockResolvedValue({ inventories: [] })
      },
      getInstancesAction: {
        call: jest.fn().mockResolvedValue({
          inventories: [
            {
              uuid: 'zlr-instance',
              name: 'ZLR',
              serviceType: 'ZLR',
              state: 'Deployed',
              healthStatus: 'Healthy',
              managementAddress: 'https://zlr.example.local'
            },
            {
              uuid: 'zcenter-instance',
              name: 'ZCenter',
              serviceType: 'ZCenter',
              state: 'Deployed',
              healthStatus: 'Healthy',
              managementAddress: 'https://zcenter.example.local'
            }
          ]
        })
      }
    })

    const cards = await service.listCards()

    expect(cards.find(card => card.serviceType === 'ZLR')).toMatchObject({
      status: 'deployed',
      overviewPath: '/virtualization-platform-service/zlr-service',
      managementAddress: 'https://zlr.example.local'
    })
    expect(cards.find(card => card.serviceType === 'ZCenter')).toMatchObject({
      status: 'deployed',
      overviewPath: '/virtualization-platform-service/zcenter-service',
      managementAddress: 'https://zcenter.example.local'
    })
  })

  it('ignores platform service records without a recognizable service type', async () => {
    const queryPackageAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'pkg-unknown',
            name: 'unknown-service.qcow2',
            status: 'Uploading',
            currentStage: 'UploadFile',
            progress: 72,
            lastOpDate: '2026-07-14 15:00:00'
          }
        ]
      })
    }
    const getInstancesAction = {
      call: jest.fn().mockResolvedValue({ inventories: [] })
    }
    const service = createServiceWith({
      queryPackageAction,
      getInstancesAction
    })

    const cards = await service.listCards()

    expect(cards.find(card => card.serviceType === 'ZCenter')).toMatchObject({
      status: 'not-installed'
    })
    expect(cards.find(card => card.serviceType === 'ZLR')).toMatchObject({
      status: 'not-installed'
    })
  })

  it('uses upload action inventory when package query is not immediately consistent', async () => {
    process.env.NODE_ENV = 'production'
    const uploadPackageAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          uuid: 'pkg-zcenter',
          name: 'zcenter-service.qcow2',
          serviceType: 'ZCenter',
          artifactType: 'Qcow2',
          status: 'Uploaded',
          version: '1.0.0',
          lastOpDate: '2026-07-07 14:00:00'
        }
      })
    }
    const queryPackageAction = {
      call: jest.fn().mockRejectedValue(new Error('query is eventually consistent'))
    }
    const getInstancesAction = {
      call: jest.fn()
    }

    const service = createServiceWith({
      uploadPackageAction,
      queryPackageAction,
      getInstancesAction
    })

    await expect(
      service.uploadPackage({
        serviceType: 'ZCenter',
        packageName: 'zcenter-service.qcow2',
        backupStorageUuid: 'bs-1',
        url: 'https://example.local/zcenter-service.qcow2'
      })
    ).resolves.toMatchObject({
      platformService: {
        serviceType: 'ZCenter',
        status: 'package-uploaded',
        packageUuid: 'pkg-zcenter',
        packageName: 'zcenter-service.qcow2',
        version: '1.0.0'
      }
    })

    expect(uploadPackageAction.call).toHaveBeenCalledWith(
      {
        name: 'zcenter-service.qcow2',
        serviceType: 'ZCenter',
        artifactType: 'Qcow2',
        backupStorageUuid: 'bs-1',
        url: 'https://example.local/zcenter-service.qcow2'
      },
      {}
    )
    expect(queryPackageAction.call).not.toHaveBeenCalled()
    expect(getInstancesAction.call).not.toHaveBeenCalled()
  })

  it('uploads ZLR packages through the platform service upload API', async () => {
    process.env.NODE_ENV = 'production'
    const uploadPackageAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          uuid: 'pkg-zlr',
          name: 'zlr-service.qcow2',
          serviceType: 'ZLR',
          artifactType: 'Qcow2',
          status: 'Uploaded',
          version: '1.0.0',
          lastOpDate: '2026-07-07 15:00:00'
        }
      })
    }
    const service = createServiceWith({
      uploadPackageAction
    })

    await expect(
      service.uploadPackage({
        serviceType: 'ZLR',
        packageName: 'zlr-service.qcow2',
        backupStorageUuid: 'bs-1',
        url: 'https://example.local/zlr-service.qcow2'
      })
    ).resolves.toMatchObject({
      platformService: {
        serviceType: 'ZLR',
        status: 'package-uploaded',
        packageUuid: 'pkg-zlr',
        packageName: 'zlr-service.qcow2'
      }
    })

    expect(uploadPackageAction.call).toHaveBeenCalledWith(
      {
        name: 'zlr-service.qcow2',
        serviceType: 'ZLR',
        artifactType: 'Qcow2',
        backupStorageUuid: 'bs-1',
        url: 'https://example.local/zlr-service.qcow2'
      },
      {}
    )
  })

  it('lets the backend choose backup storage when upload does not specify one', async () => {
    process.env.NODE_ENV = 'production'
    const uploadPackageAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          uuid: 'pkg-zlr',
          name: 'zlr-service.qcow2',
          serviceType: 'ZLR',
          artifactType: 'Qcow2',
          status: 'Uploading',
          uploadFileUrl: 'http://example.local/direct-upload',
          currentStage: 'UploadFile',
          progress: 10,
          lastOpDate: '2026-07-09 15:00:00'
        }
      })
    }
    const service = createServiceWith({
      uploadPackageAction
    })

    await expect(
      service.uploadPackage({
        serviceType: 'ZLR',
        packageName: 'zlr-service.qcow2',
        url: 'https://example.local/zlr-service.qcow2',
        hash: 'hash-1'
      })
    ).resolves.toMatchObject({
      platformService: {
        serviceType: 'ZLR',
        status: 'uploading',
        packageUuid: 'pkg-zlr',
        packageName: 'zlr-service.qcow2',
        currentStage: 'UploadFile',
        progress: 10
      },
      packageUuid: 'pkg-zlr'
    })

    expect(uploadPackageAction.call).toHaveBeenCalledWith(
      {
        name: 'zlr-service.qcow2',
        serviceType: 'ZLR',
        artifactType: 'Qcow2',
        url: 'https://example.local/zlr-service.qcow2',
        hash: 'hash-1'
      },
      {}
    )
  })

  it('records platform service URL upload API details when action context is provided', async () => {
    process.env.NODE_ENV = 'production'
    const uploadPackageAction = {
      call: jest.fn().mockResolvedValue({
        longJobInventory: {
          uuid: 'long-job-url-2',
          apiId: 'api-url-2',
          jobName: 'APIUploadPlatformServicePackageMsg',
          targetResourceUuid: 'pkg-zlr'
        },
        inventory: {
          uuid: 'pkg-zlr',
          name: 'zlr-service.qcow2',
          serviceType: 'ZLR',
          artifactType: 'Qcow2',
          status: 'Uploaded',
          lastOpDate: '2026-07-09 15:00:00'
        }
      })
    }
    const service = createServiceWith({
      uploadPackageAction
    })

    await expect(
      service.uploadPackage(
        {
          serviceType: 'ZLR',
          packageName: 'zlr-service.qcow2',
          backupStorageUuid: 'bs-1',
          url: 'https://example.local/zlr-service.qcow2'
        },
        {
          actionId: 'action-2',
          taskId: 'action-2'
        }
      )
    ).resolves.toMatchObject({
      platformService: {
        serviceType: 'ZLR',
        status: 'package-uploaded',
        packageUuid: 'pkg-zlr'
      },
      longJobUuid: 'long-job-url-2',
      packageUuid: 'pkg-zlr'
    })

    expect(uploadPackageAction.call).toHaveBeenCalledWith(
      {
        name: 'zlr-service.qcow2',
        serviceType: 'ZLR',
        artifactType: 'Qcow2',
        backupStorageUuid: 'bs-1',
        url: 'https://example.local/zlr-service.qcow2'
      },
      {
        actionId: 'action-2',
        taskId: 'action-2'
      }
    )
  })

  it('normalizes URL upload long job uuid from a direct response field', async () => {
    process.env.NODE_ENV = 'production'
    const uploadPackageAction = {
      call: jest.fn().mockResolvedValue({
        longJobUuid: 'long-job-direct',
        inventory: {
          uuid: 'pkg-zlr',
          name: 'zlr-service.qcow2',
          serviceType: 'ZLR',
          artifactType: 'Qcow2',
          status: 'Uploading',
          lastOpDate: '2026-07-09 15:00:00'
        }
      })
    }
    const service = createServiceWith({
      uploadPackageAction
    })

    await expect(
      service.uploadPackage({
        serviceType: 'ZLR',
        packageName: 'zlr-service.qcow2',
        url: 'https://example.local/zlr-service.qcow2'
      })
    ).resolves.toMatchObject({
      longJobUuid: 'long-job-direct',
      packageUuid: 'pkg-zlr'
    })
  })

  it('normalizes URL upload long job uuid from inventory uuid and falls back to apiId', async () => {
    process.env.NODE_ENV = 'production'
    const uploadPackageAction = {
      call: jest
        .fn()
        .mockResolvedValueOnce({
          inventory: {
            uuid: 'long-job-inventory',
            apiId: 'api-inventory',
            jobName: 'APIUploadPlatformServicePackageMsg',
            targetResourceUuid: 'pkg-zlr'
          }
        })
        .mockResolvedValueOnce({
          inventory: {
            apiId: 'api-only',
            jobName: 'APIUploadPlatformServicePackageMsg',
            targetResourceUuid: 'pkg-zlr'
          }
        })
    }
    const service = createServiceWith({
      uploadPackageAction
    })
    const payload = {
      serviceType: 'ZLR',
      packageName: 'zlr-service.qcow2',
      url: 'https://example.local/zlr-service.qcow2'
    }

    await expect(service.uploadPackage(payload)).resolves.toMatchObject({
      longJobUuid: 'long-job-inventory',
      packageUuid: 'pkg-zlr'
    })
    await expect(service.uploadPackage(payload)).resolves.toMatchObject({
      longJobUuid: 'api-only',
      packageUuid: 'pkg-zlr'
    })
  })

  it('normalizes URL upload long job uuid from longJobInventory and parsed jobResult', async () => {
    process.env.NODE_ENV = 'production'
    const uploadPackageAction = {
      call: jest
        .fn()
        .mockResolvedValueOnce({
          longJobInventory: {
            uuid: 'long-job-inventory',
            apiId: 'api-inventory',
            jobName: 'APIUploadPlatformServicePackageMsg',
            targetResourceUuid: 'pkg-zlr'
          }
        })
        .mockResolvedValueOnce({
          jobResult: JSON.stringify({
            realUuid: 'long-job-result',
            inventory: {
              uuid: 'pkg-zcenter',
              name: 'zcenter-service.qcow2',
              serviceType: 'ZCenter',
              artifactType: 'Qcow2',
              status: 'Uploading'
            }
          })
        })
    }
    const service = createServiceWith({
      uploadPackageAction
    })

    await expect(
      service.uploadPackage({
        serviceType: 'ZLR',
        packageName: 'zlr-service.qcow2',
        url: 'https://example.local/zlr-service.qcow2'
      })
    ).resolves.toMatchObject({
      longJobUuid: 'long-job-inventory',
      packageUuid: 'pkg-zlr'
    })

    await expect(
      service.uploadPackage({
        serviceType: 'ZCenter',
        packageName: 'zcenter-service.qcow2',
        url: 'https://example.local/zcenter-service.qcow2'
      })
    ).resolves.toMatchObject({
      longJobUuid: 'long-job-result',
      packageUuid: 'pkg-zcenter',
      platformService: {
        serviceType: 'ZCenter',
        packageUuid: 'pkg-zcenter'
      }
    })
  })

  it('rejects package upload when URL is missing from the current backend contract', async () => {
    process.env.NODE_ENV = 'production'
    const uploadPackageAction = {
      call: jest.fn()
    }
    const service = createServiceWith({
      uploadPackageAction
    })

    await expect(
      service.uploadPackage({
        serviceType: 'ZLR',
        packageName: 'zlr-service.qcow2',
        backupStorageUuid: 'bs-1',
        url: ''
      })
    ).rejects.toThrow('Platform service package URL must be an http(s) .qcow2 URL.')

    expect(uploadPackageAction.call).not.toHaveBeenCalled()
  })

  it('queries platform service VM instances without action record arguments', async () => {
    const getVmInstancesAction = {
      call: jest.fn().mockResolvedValue({
        inventories: [
          {
            uuid: 'vm-1',
            name: 'zcenter-vm',
            state: 'Running',
            type: 'MevocoVm',
            hypervisorType: 'KVM',
            platform: 'Linux',
            hostUuid: 'host-1',
            zoneUuid: 'zone-1',
            clusterUuid: 'cluster-1',
            vmNics: [
              {
                ip: '192.168.0.20',
                gateway: '192.168.0.1',
                netmask: '255.255.255.0',
                l3NetworkUuid: 'l3-1'
              }
            ],
            allVolumes: [{ type: 'Root', primaryStorageUuid: 'ps-1' }],
            cpuNum: 2,
            memorySize: 4 * 1024 ** 3
          }
        ]
      })
    }
    const zqlService = {
      call: jest.fn().mockResolvedValue({
        results: [
          { inventories: [{ uuid: 'zone-1', name: 'zone-a' }] },
          { inventories: [{ uuid: 'cluster-1', name: 'cluster-a' }] },
          { inventories: [{ uuid: 'host-1', name: 'host-a' }] },
          { inventories: [{ uuid: 'ps-1', name: 'ps-a' }] },
          { inventories: [{ uuid: 'l3-1', name: 'network-a' }] }
        ]
      })
    }
    const service = createServiceWith({
      getVmInstancesAction,
      zqlService
    })

    await expect(service.getVmInstances('instance-zcenter', { taskId: 'task-1' })).resolves.toEqual(
      [
        {
          uuid: 'vm-1',
          name: 'zcenter-vm',
          state: 'Running',
          type: 'MevocoVm',
          hypervisorType: 'KVM',
          platform: 'Linux',
          hostUuid: 'host-1',
          defaultIp: '192.168.0.20',
          ipAddress: '192.168.0.20',
          gateway: '192.168.0.1',
          netmask: '255.255.255.0',
          dataCenter: 'zone-a',
          runningLocation: 'host-a',
          storageLocation: 'ps-a',
          distributedPortGroup: 'network-a',
          cpuNum: 2,
          memorySize: 4 * 1024 ** 3
        }
      ]
    )

    expect(getVmInstancesAction.call).toHaveBeenCalledWith({ uuid: 'instance-zcenter' })
    expect(zqlService.call).toHaveBeenCalledTimes(1)
    expect(zqlService.call.mock.calls[0]?.[0]).toBe(
      [
        "query Zone.uuid,name where uuid in ('zone-1')",
        "query Cluster.uuid,name where uuid in ('cluster-1')",
        "query host.uuid,name where uuid in ('host-1')",
        "query primaryStorage.uuid,name where uuid in ('ps-1')",
        "query L3Network.uuid,name where uuid in ('l3-1')"
      ].join(';')
    )
  })
})
