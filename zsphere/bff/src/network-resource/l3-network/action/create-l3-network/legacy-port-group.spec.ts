jest.mock('@/base/action-service', () => ({
  ActionService: class ActionService {
    actionHelper = jest.fn()
  }
}))

import type { CreateL3NetworkInputParam } from '../../l3-network.model'
import { CreateL3NetworkActionService } from './index'

const action = { actionId: 'action-1', total: 1 }
const payload: CreateL3NetworkInputParam = {
  name: 'flat-port-group',
  l2NetworkUuid: 'flat-switch',
  showNetworkServiceType: 'Flat',
  enableIPAM: false,
  ipVersion: 4,
  vlan: 120
}

function setup() {
  const service = new CreateL3NetworkActionService() as CreateL3NetworkActionService & {
    actionHelper: jest.Mock
  }
  const createPortGroup = jest.fn().mockResolvedValue({ inventory: { uuid: 'created-group' } })
  const assertNoZnsSwitch = jest.fn().mockResolvedValue(undefined)
  Object.assign(service, {
    createPortGroupAction: { call: createPortGroup },
    znsMutationGuardService: { assertNoZnsSwitch },
    queryNetworkServiceProviderAction: { call: jest.fn().mockResolvedValue({ inventories: [] }) },
    queryL2NetworkAction: {
      call: jest.fn().mockResolvedValue({ inventories: [{ uuid: 'flat-switch' }] })
    },
    attachNetworkServiceToL3NetworkAction: { call: jest.fn().mockResolvedValue({}) }
  })
  return { service, createPortGroup, assertNoZnsSwitch }
}

describe('createL3Network legacy port group mutation', () => {
  it('rejects the removed network service type at the shared create entry', async () => {
    const { service, createPortGroup } = setup()
    await expect(service.create({ ...payload, showNetworkServiceType: 'ZNS' }, action))
      .rejects.toMatchObject({ extensions: { code: 'UNSUPPORTED_NETWORK_SERVICE_TYPE' } })
    expect(createPortGroup).not.toHaveBeenCalled()
  })

  it('rejects a hidden parent switch before creating a port group', async () => {
    const { service, createPortGroup, assertNoZnsSwitch } = setup()
    const error = new Error('This network is read-only')
    assertNoZnsSwitch.mockRejectedValueOnce(error)
    await expect(service.create({ ...payload, l2NetworkUuid: 'hidden-switch' }, action))
      .rejects.toBe(error)
    expect(assertNoZnsSwitch).toHaveBeenCalledWith(['hidden-switch'])
    expect(createPortGroup).not.toHaveBeenCalled()
  })

  it('still creates a regular Flat port group', async () => {
    const { service, createPortGroup } = setup()

    expect(service.createL3Network({ action, payload })).toEqual({ actionId: 'action-1' })
    const [, , create] = service.actionHelper.mock.calls[0]
    await expect(create(payload, 'task-1')).resolves.toEqual({ id: 'created-group' })
    expect(createPortGroup).toHaveBeenCalledWith(
      expect.objectContaining({ vSwitchUuid: 'flat-switch', vlan: 120, enableIPAM: false }),
      { actionId: 'action-1', taskId: 'task-1' }
    )
  })
})
