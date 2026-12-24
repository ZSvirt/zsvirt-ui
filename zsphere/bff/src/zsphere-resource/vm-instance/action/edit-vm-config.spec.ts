import { EditVmInstanceConfigService } from './edit-vm-config'

describe('EditVmInstanceConfigService', () => {
  it('passes encryption to data volume creation without changing encryption after creation', async () => {
    const pendingTasks: Promise<unknown>[] = []
    const defaultService = {
      actionFn: jest.fn().mockResolvedValue(undefined),
      attachPciDeviceToVmFn: jest.fn().mockResolvedValue(undefined),
      detachFromVmFn: jest.fn().mockResolvedValue(undefined),
      setVmInstanceGpuOfferingFn: jest.fn().mockResolvedValue(undefined),
      updateVminstanceFn: jest.fn().mockResolvedValue(undefined)
    }
    const createDataVolumeAction = {
      call: jest.fn().mockResolvedValue({
        inventory: {
          uuid: 'volume-uuid'
        }
      })
    }
    const attachDataVolumeToVmAction = {
      call: jest.fn().mockResolvedValue(undefined)
    }
    const changeVolumeEncryptionService = {
      actionFn: jest.fn().mockResolvedValue(undefined)
    }
    const target = new EditVmInstanceConfigService() as any

    target.actionHelper = jest.fn((input, _resourceType, callback) => {
      input.payload.forEach(payload => {
        pendingTasks.push(callback(payload, 'task-id'))
      })
    })
    target.createDataVolumeAction = createDataVolumeAction
    target.attachDataVolumeToVmAction = attachDataVolumeToVmAction
    target.changeVolumeEncryptionService = changeVolumeEncryptionService

    const service = new Proxy(target, {
      get(currentTarget, prop, receiver) {
        if (prop in currentTarget) {
          return Reflect.get(currentTarget, prop, receiver)
        }

        return defaultService
      }
    })

    service.editVmInstanceConfig({
      action: {
        actionId: 'action-id'
      },
      payload: [
        {
          resourceUuid: 'vm-uuid',
          createDataVolumeInEditVmPayload: [
            {
              index: 0,
              name: 'Data-for-vm',
              diskSize: 1024,
              primaryStorageUuid: 'ps-uuid',
              encrypted: true
            }
          ]
        }
      ]
    })

    await Promise.all(pendingTasks)

    expect(createDataVolumeAction.call).toHaveBeenCalledWith(
      expect.objectContaining({
        encrypted: true
      }),
      {
        actionId: 'action-id',
        taskId: 'task-id'
      }
    )
    expect(changeVolumeEncryptionService.actionFn).not.toHaveBeenCalled()
    expect(attachDataVolumeToVmAction.call).toHaveBeenCalledWith(
      {
        vmInstanceUuid: 'vm-uuid',
        volumeUuid: 'volume-uuid'
      },
      {
        actionId: 'action-id',
        taskId: 'task-id'
      }
    )
  })
})
