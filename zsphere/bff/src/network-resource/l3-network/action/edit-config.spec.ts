jest.mock('@/base/action-service', () => ({
  ActionService: class ActionService {}
}))

jest.mock('@/api/zstack/AttachNetworkServiceToL3NetworkAction', () => ({
  AttachNetworkServiceToL3NetworkAction: class AttachNetworkServiceToL3NetworkAction {}
}))

jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/api/zstack/ChangeL3NetworkDhcpIpAddressAction', () => ({
  ChangeL3NetworkDhcpIpAddressAction: class ChangeL3NetworkDhcpIpAddressAction {}
}))

jest.mock('@/api/zstack/DetachNetworkServiceFromL3NetworkAction', () => ({
  DetachNetworkServiceFromL3NetworkAction: class DetachNetworkServiceFromL3NetworkAction {}
}))

jest.mock('@/api/zstack/SetL3NetworkMtuAction', () => ({
  SetL3NetworkMtuAction: class SetL3NetworkMtuAction {}
}))

jest.mock('@/api/zstack/UpdateL2NetworkVirtualNetworkIdAction', () => ({
  UpdateL2NetworkVirtualNetworkIdAction: class UpdateL2NetworkVirtualNetworkIdAction {}
}))

jest.mock('@/api/zstack/UpdateL3NetworkAction', () => ({
  UpdateL3NetworkAction: class UpdateL3NetworkAction {}
}))

jest.mock('@/api/zstack/UpdateResourceConfigAction', () => ({
  UpdateResourceConfigAction: class UpdateResourceConfigAction {}
}))

jest.mock('@/common/zql', () => ({
  __esModule: true,
  default: {
    stringify: jest.fn().mockReturnValue('query NetworkServiceProvider')
  },
  ZOp: {
    eq: 'eq',
    in: 'in'
  }
}))

jest.mock('@/network-resource/zns-network-projection/zns-mutation-guard.service', () => ({
  ZnsMutationGuardService: class ZnsMutationGuardService {}
}))

import { EditL3NetworkConfigService } from './edit-config'

interface EditPayload {
  l3NetworkUuid: string
  dhcpService?: boolean
  dhcpIpv4?: string
  dhcpIpv6?: string
  name?: string
  description?: string
  mtu?: number
}

type EditAction = (payload: EditPayload, taskId: string) => Promise<unknown>

const DHCP_NETWORK_SERVICES = ['VipQos', 'DNS', 'HostRoute', 'DHCP']

describe('EditL3NetworkConfigService DHCP network services', () => {
  const setup = async () => {
    const service = new EditL3NetworkConfigService()
    const attachNetworkService = jest.fn().mockResolvedValue({})
    const detachNetworkService = jest.fn().mockResolvedValue({})
    const changeDhcpIpAddress = jest.fn().mockResolvedValue({})
    const updateL3Network = jest.fn().mockResolvedValue({})
    const setL3NetworkMtu = jest.fn().mockResolvedValue({})
    const assertL3ProjectionsMutable = jest.fn().mockResolvedValue(undefined)
    const zqlCall = jest.fn().mockResolvedValue({
      results: [
        {
          inventories: [
            {
              uuid: 'flat-provider-uuid',
              networkServiceTypes: ['VipQos', 'DNS', 'HostRoute', 'Userdata', 'Eip', 'DHCP']
            }
          ]
        }
      ]
    })
    let editAction: EditAction | undefined

    Object.assign(service, {
      actionHelper: jest.fn((_input: unknown, _resourceType: string, action: EditAction) => {
        editAction = action
      }),
      attachNetworkServiceToL3NetworkAction: { call: attachNetworkService },
      detachNetworkServiceFromL3NetworkAction: { call: detachNetworkService },
      changeL3NetworkDhcpIpAddressAction: { call: changeDhcpIpAddress },
      updateL3NetworkAction: { call: updateL3Network },
      setL3NetworkMtuAction: { call: setL3NetworkMtu },
      znsMutationGuardService: { assertL3ProjectionsMutable },
      zqlService: { call: zqlCall }
    })

    await service.editL3NetworkConfig({
      payload: [],
      action: { actionId: 'action-id' }
    } as never)

    if (!editAction) {
      throw new Error('edit action was not registered')
    }

    return {
      editAction,
      attachNetworkService,
      detachNetworkService,
      changeDhcpIpAddress,
      updateL3Network,
      setL3NetworkMtu,
      assertL3ProjectionsMutable,
      zqlCall
    }
  }

  it('attaches all DHCP-dependent Flat network services when DHCP is enabled', async () => {
    const {
      editAction,
      attachNetworkService,
      detachNetworkService,
      updateL3Network,
      setL3NetworkMtu
    } = await setup()

    await editAction(
      {
        l3NetworkUuid: 'l3-network-uuid',
        dhcpService: true,
        dhcpIpv4: '192.168.0.2',
        name: 'network-name',
        description: 'network-description',
        mtu: 1500
      },
      'task-id'
    )

    expect(attachNetworkService).toHaveBeenCalledWith(
      {
        l3NetworkUuid: 'l3-network-uuid',
        networkServices: {
          'flat-provider-uuid': DHCP_NETWORK_SERVICES
        },
        systemTags: ['flatNetwork::DhcpServer::192.168.0.2::ipUuid::null']
      },
      { actionId: 'action-id', taskId: 'task-id' }
    )
    expect(updateL3Network).toHaveBeenCalledWith(
      {
        uuid: 'l3-network-uuid',
        name: 'network-name',
        description: 'network-description'
      },
      { actionId: 'action-id', taskId: 'task-id' }
    )
    expect(setL3NetworkMtu).toHaveBeenCalledWith(
      { l3NetworkUuid: 'l3-network-uuid', mtu: 1500 },
      { actionId: 'action-id', taskId: 'task-id' }
    )
    expect(detachNetworkService).not.toHaveBeenCalled()
  })

  it('detaches DHCP-dependent services while preserving Eip and Userdata', async () => {
    const { editAction, attachNetworkService, detachNetworkService } = await setup()

    await editAction(
      {
        l3NetworkUuid: 'l3-network-uuid',
        dhcpService: false
      },
      'task-id'
    )

    expect(detachNetworkService).toHaveBeenCalledWith(
      {
        l3NetworkUuid: 'l3-network-uuid',
        'networkServices.flat-provider-uuid': DHCP_NETWORK_SERVICES
      },
      { actionId: 'action-id', taskId: 'task-id' }
    )
    expect(attachNetworkService).not.toHaveBeenCalled()
  })

  it('changes the DHCP IP without attaching or detaching network services', async () => {
    const { editAction, attachNetworkService, detachNetworkService, changeDhcpIpAddress } =
      await setup()

    await editAction(
      {
        l3NetworkUuid: 'l3-network-uuid',
        dhcpIpv4: '192.168.0.3',
        dhcpIpv6: '2001:db8::3'
      },
      'task-id'
    )

    expect(changeDhcpIpAddress).toHaveBeenCalledWith(
      {
        l3NetworkUuid: 'l3-network-uuid',
        dhcpServerIp: '192.168.0.3',
        dhcpv6ServerIp: '2001:db8::3'
      },
      { actionId: 'action-id', taskId: 'task-id' }
    )
    expect(attachNetworkService).not.toHaveBeenCalled()
    expect(detachNetworkService).not.toHaveBeenCalled()
  })

  it('rejects a hidden port group before updating the name or DHCP', async () => {
    const { editAction, assertL3ProjectionsMutable, updateL3Network, attachNetworkService } =
      await setup()
    const error = new Error('This network is read-only')
    assertL3ProjectionsMutable.mockRejectedValueOnce(error)

    await expect(editAction({
      l3NetworkUuid: 'hidden-port-group', name: 'new-name', dhcpService: true
    }, 'task-id')).rejects.toBe(error)

    expect(assertL3ProjectionsMutable).toHaveBeenCalledWith(['hidden-port-group'])
    expect(updateL3Network).not.toHaveBeenCalled()
    expect(attachNetworkService).not.toHaveBeenCalled()
  })
})
