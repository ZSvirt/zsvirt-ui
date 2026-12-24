jest.mock('@/api/zstack/QueryL2NetworkAction', () => ({
  QueryL2NetworkAction: class QueryL2NetworkAction {}
}))

jest.mock('@/api/zstack/base/zstack-api-base', () => ({
  ZStackApiBase: class ZStackApiBase {}
}))

jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class ZQLService {} }))

import { ZnsMutationGuardService } from './zns-mutation-guard.service'

describe('ZnsMutationGuardService', () => {
  // QueryL2Network's native L2 inventory projection, not a nested PortGroupInventory.
  const flatSwitch = { uuid: 'flat-switch', type: 'virtualSwitch', vSwitchType: 'LinuxBridge' }
  const flatL2PortGroup = {
    uuid: 'flat-l2-port-group',
    type: 'portGroup',
    vSwitchType: 'LinuxBridge'
  }
  const legacyVlan = { uuid: 'legacy-vlan', type: 'L2VlanNetwork' }
  const znsSwitch = { uuid: 'zns-tz', type: 'virtualSwitch', vSwitchType: 'ZNS' }

  function setup(inventories: ReadonlyArray<Record<string, unknown>> = []) {
    const readNativeL2 = jest.fn().mockResolvedValue({ inventories })
    const readZnsSwitches = jest.fn().mockResolvedValue([])
    const service = Object.assign(new ZnsMutationGuardService(), {
      queryL2NetworkAction: { call: readNativeL2 },
      zqlService: { call: readZnsSwitches }
    })
    return { service, readNativeL2, readZnsSwitches }
  }

  it('allows confirmed ordinary native L2 targets without the virtual-switch query permission', async () => {
    const { service, readNativeL2, readZnsSwitches } = setup([
      flatSwitch,
      flatL2PortGroup,
      legacyVlan
    ])
    readZnsSwitches.mockRejectedValue(new Error('SYS.1006: virtual-switch query denied'))

    await expect(
      service.assertL2ProjectionsMutable([flatSwitch.uuid, flatL2PortGroup.uuid, legacyVlan.uuid])
    ).resolves.toBeUndefined()
    expect(readNativeL2).toHaveBeenCalledWith(
      {
        conditions: [
          {
            key: 'uuid',
            op: 'in',
            values: [flatSwitch.uuid, flatL2PortGroup.uuid, legacyVlan.uuid]
          }
        ],
        fields: ['uuid', 'type', 'vSwitchType']
      },
      { throwOnPermissionDenied: true },
      false
    )
    expect(readZnsSwitches).not.toHaveBeenCalled()
  })

  it('rejects a ZNS transport zone even though its native type is also virtualSwitch', async () => {
    const { service } = setup([flatSwitch, znsSwitch])

    await expect(
      service.assertL2ProjectionsMutable([flatSwitch.uuid, znsSwitch.uuid])
    ).rejects.toMatchObject({
      message: 'Network is unavailable',
      extensions: { code: 'NETWORK_NOT_AVAILABLE' }
    })
  })

  it.each([
    ['no visible native row', []],
    ['no matching native row', [flatL2PortGroup]],
    ['an unrecognized native inventory type', [{ ...flatSwitch, type: 'Unknown' }]],
    ['no switch backend type', [{ uuid: flatSwitch.uuid, type: 'virtualSwitch' }]],
    ['an unrecognized switch backend type', [{ ...flatSwitch, vSwitchType: 'Unknown' }]]
  ] as const)('rejects classification with %s', async (_label, inventories) => {
    const { service } = setup(inventories)

    await expect(service.assertL2ProjectionsMutable([flatSwitch.uuid])).rejects.toThrow()
  })

  it('rejects a batch if one target is not classified even when another is ordinary', async () => {
    const { service } = setup([flatSwitch])

    await expect(service.assertL2ProjectionsMutable([flatSwitch.uuid, 'unknown'])).rejects.toThrow()
  })

  it('propagates a canonical L2 read denial without making another classification request', async () => {
    const { service, readNativeL2, readZnsSwitches } = setup()
    const denied = new Error('SYS.1006: L2 query denied')
    readNativeL2.mockRejectedValue(denied)

    await expect(service.assertL2ProjectionsMutable([flatSwitch.uuid])).rejects.toBe(denied)
    expect(readZnsSwitches).not.toHaveBeenCalled()
  })

  it('rejects an L3 port group whose parent switch is ZNS', async () => {
    const { service, readZnsSwitches } = setup()
    readZnsSwitches.mockResolvedValueOnce({ results: [{ inventories: [{ uuid: 'hidden-group' }] }] })
    await expect(service.assertL3ProjectionsMutable(['hidden-group'])).rejects.toMatchObject({
      message: 'Network is unavailable',
      extensions: { code: 'NETWORK_NOT_AVAILABLE' }
    })
    expect(readZnsSwitches.mock.calls[0][0]).toContain("vSwitch.vSwitchType='ZNS'")
  })

  it('does not query the backend for an empty UUID list', async () => {
    const { service, readNativeL2, readZnsSwitches } = setup()

    await expect(service.assertL2ProjectionsMutable([])).resolves.toBeUndefined()
    expect(readNativeL2).not.toHaveBeenCalled()
    expect(readZnsSwitches).not.toHaveBeenCalled()
  })
})
