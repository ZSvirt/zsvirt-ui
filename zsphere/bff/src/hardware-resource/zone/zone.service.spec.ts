jest.mock('uuid', () => ({ v4: () => 'test-uuid' }))
jest.mock('dataloader', () => ({
  __esModule: true,
  default: jest.requireActual('dataloader')
}))
jest.mock('@nestjs/sequelize', () => ({ InjectModel: () => () => undefined }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({
  ZStackApiBase: class ZStackApiBase {}
}))
jest.mock('@/common/trans/zs-http-service/zs-http-service.service', () => ({
  ZsHttpService: class ZsHttpService {}
}))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class ZQLService {} }))
// Network counts do not use the base service's mutation task persistence.
jest.mock('@/base/action-service', () => ({ ActionService: class ActionService {} }))

import ZQL, { ZOp, ZQLAction } from '@/common/zql'
import type { ZqlObject } from '@/common/zql/zqlBuilder'

import { ZoneService } from './zone.service'

type Row = Record<string, unknown>

const zoneUuid = 'zone-1'
const tables: Record<string, Row[]> = {
  l2network: [
    { uuid: 'no-vlan', zoneUuid, type: 'L2NoVlanNetwork', vSwitchType: 'LinuxBridge' },
    { uuid: 'vlan', zoneUuid, type: 'L2VlanNetwork', vSwitchType: 'LinuxBridge' },
    { uuid: 'vxlan', zoneUuid, type: 'VxlanNetworkPool', vSwitchType: 'LinuxBridge' },
    { uuid: 'flat-switch', zoneUuid, type: 'virtualSwitch', vSwitchType: 'LinuxBridge' },
    { uuid: 'flat-port-group', zoneUuid, type: 'portGroup', vSwitchType: 'LinuxBridge' },
    { uuid: 'zns-switch', zoneUuid, type: 'virtualSwitch', vSwitchType: 'ZNS' },
    { uuid: 'zns-port-group', zoneUuid, type: 'portGroup', vSwitchType: 'ZNS' },
    { uuid: 'other-switch', zoneUuid: 'zone-2', type: 'virtualSwitch', vSwitchType: 'LinuxBridge' }
  ],
  // Authorized L3 resources need not expose their parent through an L2 join.
  l3network: [
    { uuid: 'native-network', zoneUuid },
    { uuid: 'flat-port-group', zoneUuid },
    { uuid: 'zns-port-group', zoneUuid },
    { uuid: 'other-network', zoneUuid: 'zone-2' }
  ],
  portgroup: [
    { uuid: 'flat-port-group', 'vSwitch.vSwitchType': 'LinuxBridge' },
    { uuid: 'zns-port-group', 'vSwitch.vSwitchType': 'ZNS' }
  ],
  vminstance: [],
  primarystorage: [{ zoneUuid }, { zoneUuid: 'zone-2' }],
  cluster: [{ zoneUuid }, { zoneUuid }, { zoneUuid: 'zone-2' }],
  host: [{ zoneUuid }, { zoneUuid }, { zoneUuid }, { zoneUuid: 'zone-2' }],
  backupstorage: [
    { 'zone.uuid': zoneUuid, __systemTag__: 'local' },
    { 'zone.uuid': zoneUuid, __systemTag__: 'remote' },
    { 'zone.uuid': 'zone-2', __systemTag__: 'local' }
  ],
  backupstoragezoneref: [{ zoneUuid }, { zoneUuid: 'zone-2' }],
  volume: [
    { 'primaryStorage.zoneUuid': zoneUuid, type: 'Data' },
    { 'primaryStorage.zoneUuid': zoneUuid, type: 'Root' },
    { 'primaryStorage.zoneUuid': 'zone-2', type: 'Data' }
  ]
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Execute the structured query against authorized fixture rows; keep the real
// serializer so malformed ZQL objects also fail before reaching the backend.
function select(query: ZqlObject): Row[] {
  const rows = tables[query.tableName?.toLowerCase() ?? '']
  if (!rows) throw new Error(`Unexpected table: ${query.tableName}`)
  return rows.filter(row =>
    Object.entries(query.condition ?? {}).every(([field, predicate]) => {
      if (!isObject(predicate)) return row[field] === predicate
      return Object.entries(predicate).every(([operator, operand]) => {
        if (operator === ZOp.ne) return row[field] !== operand
        if (operator !== ZOp.notIn && operator !== ZOp.in) {
          throw new Error(`Unexpected operator: ${operator}`)
        }
        let values: unknown[]
        if (Array.isArray(operand)) {
          values = operand
        } else if (isObject(operand) && isObject(operand[ZOp.query])) {
          const subquery = operand[ZOp.query] as ZqlObject
          const fields = subquery.fields
          if (!Array.isArray(fields) || fields.length !== 1) {
            throw new Error('Expected a single-field subquery')
          }
          values = select(subquery).map(result => result[fields[0]])
        } else {
          throw new Error('Unexpected membership operand')
        }
        const included = values.includes(row[field])
        return operator === ZOp.in ? included : !included
      })
    })
  )
}

function createService() {
  const queries = new Map<string, ZqlObject[]>()
  const stringify = ZQL.stringify.bind(ZQL)
  const multStringify = ZQL.multStringify.bind(ZQL)
  jest.spyOn(ZQL, 'stringify').mockImplementation(query => {
    const text = stringify(query)
    queries.set(text, [query])
    return text
  })
  jest.spyOn(ZQL, 'multStringify').mockImplementation(batch => {
    const text = multStringify(batch)
    queries.set(text, batch)
    return text
  })
  const call = jest.fn(async (text: string) => {
    const batch = queries.get(text)
    if (!batch) throw new Error('Expected a structured query')
    return {
      results: batch.map(query => {
        if (query.action !== ZQLAction.COUNT) throw new Error('Expected a count query')
        return { total: select(query).length }
      })
    }
  })
  const service = new ZoneService()
  Object.assign(service, { zqlService: { call }, ZQLService: { call } })
  return { service, call }
}

afterEach(() => jest.restoreAllMocks())

describe('zone network counts', () => {
  it('counts ordinary L2 networks in the selected zone but not ZNS resources', async () => {
    const { service } = createService()

    await expect(service.getCount(zoneUuid, 'L2Network')).resolves.toBe(5)
    await expect(service.getCount('zone-2', 'L2Network')).resolves.toBe(1)
    await expect(service.getCount('missing-zone', 'L2Network')).resolves.toBe(0)
  })

  it('excludes ZNS switches and port groups from topology without changing other totals', async () => {
    const { service } = createService()

    await expect(service.getVirtualizationZoneRelatedSummary(zoneUuid)).resolves.toEqual({
      virInstanceCount: 0,
      virPrimaryStorageCount: 1,
      virClusterCount: 2,
      virHostCount: 3,
      virImageStoreCount: 1,
      virL2NetworkCount: 4,
      virL3NetworkCount: 2
    })
    await expect(service.getVirtualizationZoneRelatedSummary('zone-2')).resolves.toEqual({
      virInstanceCount: 0,
      virPrimaryStorageCount: 1,
      virClusterCount: 1,
      virHostCount: 1,
      virImageStoreCount: 1,
      virL2NetworkCount: 1,
      virL3NetworkCount: 1
    })
  })

  it.each([
    ['Cluster', 2],
    ['PrimaryStorage', 1],
    ['VmInstance', 0],
    ['Volume', 1],
    ['BackupStorage', 1],
    ['Host', 3]
  ] as const)('preserves the existing %s count', async (entity, expected) => {
    const { service } = createService()

    await expect(service.getCount(zoneUuid, entity)).resolves.toBe(expected)
  })

  it.each(['count', 'topology'] as const)('propagates backend %s failures', async kind => {
    const { service, call } = createService()
    const error = new Error('Zone query denied')
    call.mockRejectedValueOnce(error)

    const result =
      kind === 'count'
        ? service.getCount(zoneUuid, 'L2Network')
        : service.getVirtualizationZoneRelatedSummary(zoneUuid)
    await expect(result).rejects.toBe(error)
  })
})
