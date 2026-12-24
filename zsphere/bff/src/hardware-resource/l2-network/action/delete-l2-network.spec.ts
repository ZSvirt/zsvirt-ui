jest.mock('uuid', () => ({ v4: () => 'test-uuid' }))
jest.mock('node-cron', () => ({ schedule: jest.fn() }))
jest.mock('@nestjs/sequelize', () => ({ InjectModel: () => () => undefined }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({
  ZStackApiBase: class ZStackApiBase {}
}))
jest.mock('@/common/trans/zs-http-service/zs-http-service.service', () => ({
  ZsHttpService: class ZsHttpService {}
}))
jest.mock('@/base/action-service', () => ({
  ActionService: class ActionService {
    actionHelper = jest.fn()
  }
}))
jest.mock('@/api/zstack/DeleteL2NetworkAction', () => ({
  DeleteL2NetworkAction: class DeleteL2NetworkAction {}
}))
jest.mock('@/api/zstack/DeletePortGroupAction', () => ({
  DeletePortGroupAction: class DeletePortGroupAction {}
}))

import { l2NetworkType } from '../l2.network.model'
import { DeleteL2NetworkService } from './delete-l2-network'

function setup() {
  const service = new DeleteL2NetworkService() as DeleteL2NetworkService & {
    actionHelper: jest.Mock
  }
  const assertL2ProjectionsMutable = jest.fn().mockResolvedValue(undefined)
  const assertL3ProjectionsMutable = jest.fn().mockResolvedValue(undefined)
  const deleteL2Network = jest.fn().mockResolvedValue(undefined)
  const deletePortGroup = jest.fn().mockResolvedValue(undefined)
  Object.assign(service, {
    deleteL2NetworkAction: { call: deleteL2Network },
    deletePortGroupAction: { call: deletePortGroup },
    znsMutationGuardService: { assertL2ProjectionsMutable, assertL3ProjectionsMutable }
  })
  return { assertL2ProjectionsMutable, assertL3ProjectionsMutable, deleteL2Network, deletePortGroup, service }
}

describe('DeleteL2NetworkService', () => {
  it('deletes an ordinary port group through DeletePortGroup using its local UUID', async () => {
    const { assertL3ProjectionsMutable, deleteL2Network, deletePortGroup, service } = setup()
    const input = {
      action: { actionId: 'action-1', total: 1 },
      payload: [{ uuid: 'flat-port-group-uuid', l2NetworkType: l2NetworkType.PortGroup }]
    }

    await expect(service.deleteL2Networks(input)).resolves.toEqual({ actionId: 'action-1' })
    expect(assertL3ProjectionsMutable).toHaveBeenCalledWith(['flat-port-group-uuid'])

    const action = service.actionHelper.mock.calls[0][2]
    await action(input.payload[0], 'task-1')
    expect(deletePortGroup).toHaveBeenCalledWith(
      { uuid: 'flat-port-group-uuid' },
      { actionId: 'action-1', taskId: 'task-1' }
    )
    expect(deleteL2Network).not.toHaveBeenCalled()
  })

  it('checks a port group UUID before scheduling an unsupported delete', async () => {
    const { assertL3ProjectionsMutable, deletePortGroup, service } = setup()
    const error = new Error('This network is read-only')
    assertL3ProjectionsMutable.mockRejectedValueOnce(error)

    await expect(service.deleteL2Networks({
      action: { actionId: 'action-2', total: 1 },
      payload: [{ uuid: 'hidden-port-group', l2NetworkType: l2NetworkType.PortGroup }]
    })).rejects.toBe(error)
    expect(service.actionHelper).not.toHaveBeenCalled()
    expect(deletePortGroup).not.toHaveBeenCalled()
  })

  it('checks a transport-zone UUID before scheduling an unsupported delete', async () => {
    const { assertL2ProjectionsMutable, service } = setup()
    assertL2ProjectionsMutable.mockRejectedValueOnce(
      new Error('ZNS transport zones cannot be deleted')
    )
    const input = {
      action: { actionId: 'action-2', total: 1 },
      payload: [{ uuid: 'zns-transport-zone-uuid', l2NetworkType: l2NetworkType.VirtualSwitch }]
    }

    await expect(service.deleteL2Networks(input)).rejects.toThrow(
      'ZNS transport zones cannot be deleted'
    )
    expect(assertL2ProjectionsMutable).toHaveBeenCalledWith(['zns-transport-zone-uuid'])
    expect(service.actionHelper).not.toHaveBeenCalled()
  })
})
