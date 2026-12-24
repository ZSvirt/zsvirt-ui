jest.mock('uuid', () => ({ v4: () => 'test-uuid' }))
jest.mock('node-cron', () => ({ schedule: jest.fn() }))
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
jest.mock('@/base/action-service', () => ({ ActionService: class ActionService {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class ZQLService {} }))

import { Op } from '@/api/zstack/base/query-base'
import type { Condition, QueryAction } from '@/common/model/action-query.model'

import { L3NetworkQueryType } from '../l3-network.model'
import { QueryL3NetworkService } from './query.service'

const hostCondition = { key: 'hostUuid', value: 'host-1' }
const clusterCondition = { key: 'clusterUuid', value: 'cluster-1' }
const clusterTypeCondition = { key: 'l2Network.cluster.type', value: 'zstack' }

function createService() {
  const service = new QueryL3NetworkService()
  const call = jest.fn().mockResolvedValue({ results: [{ inventories: [], total: 0 }] })
  Object.assign(service, { zqlService: { call } })
  return { service, call }
}

function createQuery(scope: Condition[]): QueryAction {
  return {
    type: L3NetworkQueryType.CreateInstance,
    conditions: [
      clusterTypeCondition,
      { key: 'zoneUuid', value: 'zone-1' },
      { key: 'defaultFilter', value: 'NOT_DEFAULT' },
      { key: 'state', value: 'Enabled' },
      { key: 'name', value: 'demo', op: Op.like },
      { key: 'toPublic', values: ['None'] },
      ...scope
    ],
    extraConditions: [],
    limit: 20,
    start: 20
  }
}

const visibilityFilter = "uuid not in (query PortGroup.uuid where vSwitch.vSwitchType='ZNS')"

describe('public L3 network queries', () => {
  it('uses the same visibility for lists, counts and direct detail lookups', async () => {
    const { service, call } = createService()
    jest.spyOn(service, 'getSystemTags').mockResolvedValue({})
    const query = createQuery([clusterCondition, hostCondition])
    await service.query(query)
    await service.query(query, true)
    await service.query({ conditions: [{ key: 'uuid', value: 'hidden-port-group' }] })

    for (const [zql] of call.mock.calls) {
      expect(zql).toContain(visibilityFilter)
    }
    expect(call.mock.calls[0][0]).toMatch(/^query L3Network/)
    expect(call.mock.calls[1][0]).toMatch(/^count L3Network/)
    expect(call.mock.calls[0][0]).toContain('limit 20 offset 20')
    expect(call.mock.calls[1][0]).toContain('limit 20 offset 20')
    expect(call.mock.calls[0][0]).toContain("query L2NetworkHostRef.l2NetworkUuid where hostUuid='host-1'")
    expect(call.mock.calls[2][0]).toContain("uuid='hidden-port-group'")
  })

  it('intersects the attach-NIC candidates from the management node with public networks', async () => {
    const { service, call } = createService()
    await service.query({
      type: L3NetworkQueryType.AttachVmNicCandiate,
      extraConditions: [{ key: 'vmInstanceUuid', value: 'vm-1' }]
    }, true)
    expect(call.mock.calls[0][0]).toContain("api='GetVmAttachableL3Network'")
    expect(call.mock.calls[0][0]).toContain("vmInstanceUuid='vm-1'")
    expect(call.mock.calls[0][0]).toContain(visibilityFilter)
  })

  it('intersects OVF storage candidates with public networks', async () => {
    const { service, call } = createService()
    await service.query({
      ...createQuery([clusterCondition]),
      type: L3NetworkQueryType.CREATE_OVF,
      extraConditions: [
        { key: 'backupStorageUuid', value: 'storage-1' },
        { key: 'zoneUuid', value: 'zone-1' }
      ]
    }, true)
    expect(call.mock.calls[0][0]).toContain("api='GetInterdependentL3NetworksBackupStorages'")
    expect(call.mock.calls[0][0]).toContain("backupStorageUuid='storage-1'")
    expect(call.mock.calls[0][0]).toContain(visibilityFilter)
  })

  it('propagates a failed backend network query rather than returning an empty list', async () => {
    const { service, call } = createService()
    const failure = new Error('ZNS network query failed')
    call.mockRejectedValue(failure)

    await expect(service.query(createQuery([hostCondition]), true)).rejects.toBe(failure)
  })
})
