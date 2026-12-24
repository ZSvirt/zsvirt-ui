jest.mock('uuid', () => ({ v4: () => 'test-uuid' }))
jest.mock('node-cron', () => ({ schedule: jest.fn() }))
jest.mock('dataloader', () => ({
  __esModule: true,
  default: class DataLoader {
    constructor(_batch: unknown) {}
  }
}))
jest.mock('@nestjs/sequelize', () => ({ InjectModel: () => () => undefined }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({
  ZStackApiBase: class ZStackApiBase {}
}))
jest.mock('@/common/trans/zs-http-service/zs-http-service.service', () => ({
  ZsHttpService: class ZsHttpService {}
}))
jest.mock('@/base/action-service', () => ({ ActionService: class ActionService {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class ZQLService {} }))

import { L3NetworkService } from './l3-network.service'

const flatSwitch = {
  uuid: 'flat-switch',
  vSwitchType: 'LinuxBridge',
  portGroups: [{ uuid: 'flat-port-group' }]
}

function createSwitchService(inventories: unknown[]) {
  const service = new L3NetworkService()
  const zqlCall = jest.fn().mockResolvedValue({ results: [{ inventories }] })
  Object.assign(service, { zqlService: { call: zqlCall } })
  return { service, zqlCall }
}

describe('public L3 network associations', () => {
  it('preserves port group VLAN data and lookup order', async () => {
    const service = new L3NetworkService()
    const portGroup = { uuid: 'flat-port-group', vlanId: '100' }
    const call = jest.fn().mockResolvedValue({ inventories: [portGroup] })
    Object.assign(service, { queryPortGroupAction: { call } })

    await expect(service._getPortGroup(['missing', portGroup.uuid, portGroup.uuid])).resolves.toEqual([
      undefined, portGroup, portGroup
    ])
  })

  it('excludes ZNS switches in the association query while preserving ordinary switch data', async () => {
    const { service, zqlCall } = createSwitchService([flatSwitch])
    await expect(service._getVswitch(['hidden-port-group', 'flat-port-group'])).resolves.toEqual([
      null, flatSwitch
    ])
    expect(zqlCall.mock.calls[0][0]).toContain(
      "uuid not in (query L2VirtualSwitchNetwork.uuid where vSwitchType='ZNS')"
    )
  })

  it('does not request backend resources for an empty switch batch', async () => {
    const { service, zqlCall } = createSwitchService([])
    await expect(service._getVswitch([])).resolves.toEqual([])
    expect(zqlCall).not.toHaveBeenCalled()
  })
})
