jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))
jest.mock('@/api/zstack/GetZMigrateGatewayVmInstancesAction', () => ({
  GetZMigrateGatewayVmInstancesAction: class GetZMigrateGatewayVmInstancesAction {}
}))
jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined
}))
jest.mock('@/model/zs-session.model', () => ({
  ZsSession: class ZsSession {}
}))

const mockStringify = jest.fn((zqlObject: Record<string, unknown>) => {
  if (zqlObject.action === 'search') {
    return `search '${zqlObject.keyword}'`
  }

  return `query ${zqlObject.tableName}`
})
const mockMultStringify = jest.fn(() => 'query related resources')

jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: {
    stringify: mockStringify,
    multStringify: mockMultStringify
  },
  ZOp: {
    and: 'and',
    query: 'query',
    eq: 'eq',
    in: 'in',
    like: 'like',
    ne: 'ne',
    notIn: 'notIn',
    or: 'or'
  },
  ZQLAction: {
    QUERY: 'query',
    SEARCH: 'search'
  }
}))

import { SearchResourceService } from '../resource.service'

function createServiceWith(overrides: Record<string, unknown> = {}): SearchResourceService {
  const service = new SearchResourceService()
  Object.assign(service as unknown as Record<string, unknown>, {
    context: {
      req: {
        headers: {
          'x-session-id': 'session-1'
        }
      }
    },
    zsSession: {
      findOne: jest.fn().mockResolvedValue({ sessionId: 'session-1' })
    },
    getZMigrateGatewayVmInstancesAction: {
      call: jest.fn().mockResolvedValue({ gatewayVmInstances: [] })
    },
    ...overrides
  })

  return service
}

describe('SearchResourceService', () => {
  beforeEach(() => {
    mockStringify.mockClear()
    mockMultStringify.mockClear()
  })

  it('filters excluded vm types from global search results', async () => {
    const zqlService = {
      call: jest
        .fn()
        .mockResolvedValueOnce({
          results: [
            {
              total: 4,
              inventories: [
                {
                  uuid: 'vm-zlr',
                  resourceName: 'ZLR 服务',
                  resourceType: 'VmInstanceVO'
                },
                {
                  uuid: 'vm-zcenter',
                  resourceName: 'ZCenter 服务',
                  resourceType: 'VmInstanceVO'
                },
                {
                  uuid: 'vm-template',
                  resourceName: '模板虚拟机',
                  resourceType: 'VmInstanceVO'
                },
                {
                  uuid: 'vm-business',
                  resourceName: '业务虚拟机',
                  resourceType: 'VmInstanceVO'
                }
              ]
            }
          ]
        })
        .mockResolvedValueOnce({
          results: [
            {
              name: 'zoneList',
              inventories: []
            },
            {
              name: 'vmInstanceList',
              inventories: [
                {
                  uuid: 'vm-business',
                  hypervisorType: 'KVM'
                }
              ]
            }
          ]
        })
    }
    const service = createServiceWith({
      zqlService
    })

    await expect(service.search('服务', '')).resolves.toEqual({
      list: [
        {
          uuid: 'vm-business',
          resourceName: '业务虚拟机',
          resourceType: 'VmInstanceVO'
        }
      ],
      total: 1
    })
    expect(mockMultStringify).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          tableName: 'vmInstance',
          condition: {
            type: { notIn: ['TemplateVM', 'MevocoVm'] }
          }
        })
      ])
    )
  })

  it('omits ZNS switches and port groups from search results and total', async () => {
    const flatSwitch = {
      uuid: 'flat-switch',
      resourceName: 'Flat switch',
      resourceType: 'L2VirtualSwitchNetworkVO'
    }
    const flatPortGroup = {
      uuid: 'flat-group',
      resourceName: 'Flat port group',
      resourceType: 'PortGroupVO'
    }
    const zqlService = {
      call: jest
        .fn()
        .mockResolvedValueOnce({
          results: [
            {
              total: 5,
              inventories: [
                flatSwitch,
                flatPortGroup,
                { ...flatSwitch, uuid: 'zns-switch' },
                { ...flatPortGroup, uuid: 'zns-group' },
                { ...flatPortGroup, uuid: 'zns-group', resourceType: 'L3NetworkVO' }
              ]
            }
          ]
        })
        .mockResolvedValueOnce({
          results: [
            { name: 'visibleL2Networks', inventories: [{ uuid: flatSwitch.uuid }] },
            { name: 'visibleL3Networks', inventories: [{ uuid: flatPortGroup.uuid }] }
          ]
        })
    }
    const service = createServiceWith({ zqlService })

    await expect(service.search('network', '')).resolves.toEqual({
      list: [flatSwitch, { ...flatPortGroup, resourceType: 'L3NetworkVO' }],
      total: 2
    })
  })

  it('filters excluded vm types from ip reverse lookup zql', async () => {
    const zqlService = {
      call: jest
        .fn()
        .mockResolvedValueOnce({
          results: [
            {
              total: 0,
              inventories: []
            }
          ]
        })
        .mockResolvedValueOnce({
          results: [
            {
              inventories: [
                {
                  uuid: 'vm-business',
                  name: '业务虚拟机'
                }
              ]
            }
          ]
        })
        .mockResolvedValueOnce({
          results: [
            {
              name: 'zoneList',
              inventories: []
            },
            {
              name: 'vmInstanceList',
              inventories: [
                {
                  uuid: 'vm-business',
                  hypervisorType: 'KVM'
                }
              ]
            }
          ]
        })
    }
    const service = createServiceWith({
      zqlService
    })

    await expect(service.search('192.168.1.10', '')).resolves.toEqual({
      list: [
        {
          uuid: 'vm-business',
          resourceName: '业务虚拟机',
          resourceType: 'VmInstanceVO'
        }
      ],
      total: 1
    })
    expect(mockStringify).toHaveBeenCalledWith(
      expect.objectContaining({
        tableName: 'vmInstance',
        condition: expect.objectContaining({
          type: { notIn: ['TemplateVM', 'MevocoVm'] }
        })
      })
    )
  })
})
