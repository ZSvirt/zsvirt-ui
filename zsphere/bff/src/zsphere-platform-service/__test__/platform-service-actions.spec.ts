jest.mock('@/base/action-service', () => ({
  ActionService: class ActionService {
    actionHelper = jest.fn()
  }
}))

jest.mock('@/api/zstack/CheckPlatformServiceHealthAction', () => ({
  CheckPlatformServiceHealthAction: class CheckPlatformServiceHealthAction {}
}))
jest.mock('@/api/zstack/DeletePlatformServicePackageAction', () => ({
  DeletePlatformServicePackageAction: class DeletePlatformServicePackageAction {}
}))
jest.mock('@/api/zstack/DeployPlatformServiceAction', () => ({
  DeployPlatformServiceAction: class DeployPlatformServiceAction {}
}))
jest.mock('@/api/zstack/UndeployPlatformServiceAction', () => ({
  UndeployPlatformServiceAction: class UndeployPlatformServiceAction {}
}))
jest.mock('@/upload-session/upload-session.service', () => ({
  UploadSessionService: class UploadSessionService {}
}))

import { CheckPlatformServiceHealthService } from '../action/check-health'
import { DeletePlatformServicePackageService } from '../action/delete-package'
import { DeployPlatformServiceService } from '../action/deploy'
import { UndeployPlatformServiceService } from '../action/undeploy'

interface ActionHarness {
  actionHelper: jest.Mock
}

function assignDependencies<T extends object>(
  service: T,
  dependencies: Record<string, unknown>
): T & ActionHarness {
  return Object.assign(service, dependencies) as T & ActionHarness
}

function getActionCallback(service: ActionHarness) {
  return service.actionHelper.mock.calls[0][2] as (
    payload: Record<string, unknown>,
    taskId: string
  ) => Promise<Record<string, unknown>>
}

describe('platform service standard actions', () => {
  it('checks health as a recorded action and publishes the returned inventory', async () => {
    const checkHealthAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          uuid: 'instance-zlr',
          name: 'ZLR',
          serviceType: 'ZLR',
          state: 'Deployed',
          healthStatus: 'Healthy'
        }
      })
    }
    const service = assignDependencies(new CheckPlatformServiceHealthService(), {
      checkHealthAction
    })
    const input = {
      payload: { serviceType: 'ZLR', instanceUuid: 'instance-zlr' },
      action: { actionId: 'action-health', name: 'check health', total: 1 }
    }

    expect(service.checkPlatformServiceHealth(input)).toEqual({ actionId: 'action-health' })
    expect(checkHealthAction.call).not.toHaveBeenCalled()

    const result = await getActionCallback(service)(input.payload, 'task-health')

    expect(checkHealthAction.call).toHaveBeenCalledTimes(1)
    expect(checkHealthAction.call).toHaveBeenCalledWith(
      { uuid: 'instance-zlr' },
      { actionId: 'action-health', taskId: 'task-health' }
    )
    expect(result).toMatchObject({
      id: 'instance-zlr',
      inventory: {
        serviceType: 'ZLR',
        status: 'deployed',
        healthStatus: 'Healthy',
        instanceUuid: 'instance-zlr'
      }
    })
    expect(service.actionHelper).toHaveBeenCalledWith(
      input,
      'PlatformService',
      expect.any(Function),
      { resourceUuids: ['instance-zlr'] }
    )
  })

  it('deploys with the normalized API contract and publishes the returned inventory', async () => {
    const deployAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          uuid: 'instance-zcenter',
          name: 'zcenter',
          serviceType: 'ZCenter',
          packageUuid: 'pkg-zcenter',
          state: 'Deploying',
          currentStage: 'WaitSsh',
          progress: 35
        }
      })
    }
    const service = assignDependencies(new DeployPlatformServiceService(), { deployAction })
    const input = {
      payload: {
        serviceType: 'zcenter',
        packageUuid: 'pkg-zcenter',
        name: 'zcenter',
        clusterUuid: 'cluster-1',
        hostUuid: 'host-1',
        primaryStorageUuid: 'ps-1',
        l3NetworkUuids: ['l3-1'],
        cpuNum: 2,
        memorySize: 4 * 1024 ** 3,
        ipAddress: '192.168.0.10',
        language: 'en-US'
      },
      action: { actionId: 'action-1', name: 'deploy', total: 1 }
    }

    expect(service.deployPlatformService(input)).toEqual({ actionId: 'action-1' })
    expect(deployAction.call).not.toHaveBeenCalled()

    const result = await getActionCallback(service)(input.payload, 'task-1')

    expect(deployAction.call).toHaveBeenCalledWith(
      expect.objectContaining({
        packageUuid: 'pkg-zcenter',
        name: 'zcenter',
        clusterUuid: 'cluster-1',
        hostUuid: 'host-1',
        cpuNum: 2,
        memorySize: 4 * 1024 ** 3,
        primaryStorageUuid: 'ps-1',
        primaryStorageUuidForRootVolume: 'ps-1',
        l3NetworkUuid: 'l3-1',
        l3NetworkUuids: ['l3-1'],
        ipAddress: '192.168.0.10',
        staticIp: '192.168.0.10',
        language: 'en_US',
        allocatorStrategy: 'LeastVmPreferredHostAllocatorStrategy'
      }),
      { actionId: 'action-1', taskId: 'task-1' }
    )
    expect(result).toMatchObject({
      id: 'instance-zcenter',
      inventory: {
        serviceType: 'ZCenter',
        status: 'deploying',
        instanceUuid: 'instance-zcenter',
        currentStage: 'WaitSsh',
        progress: 35
      }
    })
    expect(service.actionHelper).toHaveBeenCalledWith(
      input,
      'PlatformService',
      expect.any(Function),
      { resourceUuids: ['pkg-zcenter'] }
    )
  })

  it('treats an already missing instance as an idempotent undeploy success', async () => {
    const undeployAction = {
      call: jest.fn().mockRejectedValue({
        error: {
          code: 'SYS.1003',
          details:
            'APIUndeployPlatformServiceMsg failed because PlatformServiceInstanceVO instance-zcenter not found'
        }
      })
    }
    const service = assignDependencies(new UndeployPlatformServiceService(), {
      undeployAction
    })
    const input = {
      payload: { serviceType: 'ZCenter', instanceUuid: 'instance-zcenter' },
      action: { actionId: 'action-3', name: 'undeploy', total: 1 }
    }

    expect(service.undeployPlatformService(input)).toEqual({ actionId: 'action-3' })
    const result = await getActionCallback(service)(input.payload, 'task-3')

    expect(undeployAction.call).toHaveBeenCalledWith(
      { uuid: 'instance-zcenter' },
      { actionId: 'action-3', taskId: 'task-3' }
    )
    expect(result).toEqual({
      id: 'instance-zcenter'
    })
  })

  it('uses the undeploy API result without waiting for card convergence', async () => {
    const undeployAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          uuid: 'instance-zlr',
          name: 'ZLR',
          serviceType: 'ZLR',
          packageUuid: 'pkg-zlr',
          state: 'Undeployed',
          healthStatus: 'Unknown',
          currentStage: 'Undeployed',
          progress: 100
        }
      })
    }
    const service = assignDependencies(new UndeployPlatformServiceService(), {
      undeployAction
    })
    const input = {
      payload: { serviceType: 'ZLR', instanceUuid: 'instance-zlr' },
      action: { actionId: 'action-6', name: 'undeploy', total: 1 }
    }

    expect(service.undeployPlatformService(input)).toEqual({ actionId: 'action-6' })
    const result = await getActionCallback(service)(input.payload, 'task-6')

    expect(undeployAction.call).toHaveBeenCalledWith(
      { uuid: 'instance-zlr' },
      { actionId: 'action-6', taskId: 'task-6' }
    )
    expect(result).toMatchObject({
      id: 'instance-zlr',
      inventory: {
        serviceType: 'ZLR',
        status: 'undeployed',
        instanceUuid: 'instance-zlr',
        currentStage: 'Undeployed',
        progress: 100
      }
    })
  })

  it('completes package deletion from the delete action result', async () => {
    const deletePackageAction = {
      call: jest.fn().mockResolvedValue({})
    }
    const uploadSessionService = {
      cancelUploadSessionsByArtifact: jest.fn().mockResolvedValue(1)
    }
    const service = assignDependencies(new DeletePlatformServicePackageService(), {
      deletePackageAction,
      uploadSessionService
    })
    const input = {
      payload: { serviceType: 'ZCenter', packageUuid: 'pkg-zcenter' },
      action: { actionId: 'action-4', name: 'delete', total: 1 }
    }

    expect(service.deletePlatformServicePackage(input)).toEqual({ actionId: 'action-4' })
    const result = await getActionCallback(service)(input.payload, 'task-4')

    expect(deletePackageAction.call).toHaveBeenCalledWith(
      { uuid: 'pkg-zcenter' },
      { actionId: 'action-4', taskId: 'task-4' }
    )
    expect(uploadSessionService.cancelUploadSessionsByArtifact).toHaveBeenCalledWith(
      'platformServicePackage',
      'pkg-zcenter',
      expect.stringContaining('deleted')
    )
    expect(result).toEqual({ id: 'pkg-zcenter' })
  })

  it('keeps package deletion successful when local upload session cancellation fails', async () => {
    const deletePackageAction = {
      call: jest.fn().mockResolvedValue({})
    }
    const uploadSessionService = {
      cancelUploadSessionsByArtifact: jest.fn().mockRejectedValue(new Error('db update failed'))
    }
    const service = assignDependencies(new DeletePlatformServicePackageService(), {
      deletePackageAction,
      uploadSessionService
    })
    const input = {
      payload: { serviceType: 'ZLR', packageUuid: 'pkg-zlr' },
      action: { actionId: 'action-5', name: 'delete', total: 1 }
    }

    expect(service.deletePlatformServicePackage(input)).toEqual({ actionId: 'action-5' })
    const result = await getActionCallback(service)(input.payload, 'task-5')

    expect(uploadSessionService.cancelUploadSessionsByArtifact).toHaveBeenCalledWith(
      'platformServicePackage',
      'pkg-zlr',
      expect.stringContaining('deleted')
    )
    expect(result).toEqual({ id: 'pkg-zlr' })
  })
})

describe('delete platform service package action result', () => {
  it('fails package deletion when the delete action fails', async () => {
    const deleteError = new Error('delete failed')
    const deletePackageAction = {
      call: jest.fn().mockRejectedValue(deleteError)
    }
    const uploadSessionService = {
      cancelUploadSessionsByArtifact: jest.fn()
    }
    const service = assignDependencies(new DeletePlatformServicePackageService(), {
      deletePackageAction,
      uploadSessionService
    })
    const input = {
      payload: { serviceType: 'ZLR', packageUuid: 'pkg-zlr' },
      action: { actionId: 'action-7', name: 'delete', total: 1 }
    }

    expect(service.deletePlatformServicePackage(input)).toEqual({ actionId: 'action-7' })
    await expect(getActionCallback(service)(input.payload, 'task-7')).rejects.toBe(deleteError)
    expect(uploadSessionService.cancelUploadSessionsByArtifact).not.toHaveBeenCalled()
  })
})
