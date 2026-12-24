import { CreateVmInstanceFromVolumeSnapshotGroupAction } from '@/api/zstack/CreateVmInstanceFromVolumeSnapshotGroupAction'

import { CreateVMFromZSVSnapshot } from './zsv-snapshot-create-vm'

jest.mock('@/base/action-service', () => ({ ActionService: class ActionService {} }))
jest.mock('@/api/zstack/base/action-advance', () => ({ ActionAdvance: class ActionAdvance {} }))

describe('CreateVMFromZSVSnapshot', () => {
  it('sends the Kernel mode tag through the management-node snapshot API', async () => {
    const post = jest.fn().mockResolvedValue({ inventory: { uuid: 'vm-1' } })
    const api = Object.assign(new CreateVmInstanceFromVolumeSnapshotGroupAction(), {
      preAction: jest.fn().mockResolvedValue({ actionId: 'action-1', sessionId: 'session-1' }),
      postAction: (_info: unknown, request: Promise<unknown>) => request,
      zsHttpService: { post }
    })
    const service = new CreateVMFromZSVSnapshot()
    const actionHelper = jest.fn((input, _resource, run) => run(input.payload, 'task-1'))
    Object.assign(service, {
      actionHelper,
      createVmInstanceFromVolumeSnapshotAction: api
    })

    const vmNicParams = JSON.stringify([{ l3NetworkUuid: 'zns-l3' }, { l3NetworkUuid: 'flat-l3' }])
    service.createVMFromZSVSnapshot({
      action: { actionId: 'action-1', name: 'Create VM from snapshot', total: 1 },
      payload: {
        name: 'snapshot-vm',
        volumeSnapshotGroupUuid: 'snapshot-group',
        defaultL3NetworkUuid: 'zns-l3',
        l3NetworkUuids: ['zns-l3', 'flat-l3'],
        vmNicParams,
        motherboardType: 'q35',
        systemTags: ['ZnsNicMode::kernel', 'l3::flat-l3::SecurityGroupUuids::flat-sg']
      }
    })
    await actionHelper.mock.results[0].value

    expect(post).toHaveBeenCalledWith(
      '/vm-instances/from/volume-snapshots/group/snapshot-group',
      expect.objectContaining({
        params: expect.objectContaining({
          defaultL3NetworkUuid: 'zns-l3',
          l3NetworkUuids: ['zns-l3', 'flat-l3'],
          vmNicParams
        }),
        systemTags: [
          'ZnsNicMode::kernel',
          'l3::flat-l3::SecurityGroupUuids::flat-sg',
          'vmMachineType::q35'
        ]
      }),
      expect.objectContaining({ actionId: 'action-1', taskId: 'task-1' })
    )
  })
})
