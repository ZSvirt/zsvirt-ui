jest.mock('uuid', () => ({ v4: () => 'test-uuid' }))
jest.mock('dataloader', () => ({
  __esModule: true,
  default: jest.requireActual('dataloader')
}))
jest.mock('@nestjs/sequelize', () => ({ InjectModel: () => () => undefined }))
jest.mock('@/common/trans/zs-http-service/zs-http-service.service', () => ({
  ZsHttpService: class ZsHttpService {}
}))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({
  ZStackApiBase: class ZStackApiBase {}
}))
jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))
// L2 query() does not use mutation task persistence from the base service.
jest.mock('@/base/action-service', () => ({
  ActionService: class ActionService {}
}))

import { Op } from '@/api/zstack/base/query-base'
import { SortDirectionValidValues } from '@/common/model/action-query.model'
import ZQL from '@/common/zql'

import { L2NetworkQueryType } from './l2.network.model'
import { L2NetworkService } from './l2.network.service'

function setup() {
  const service = new L2NetworkService()
  const queryNative = jest.fn().mockResolvedValue({ results: [{ inventories: [], total: 0 }] })
  Object.assign(service, { zqlService: { call: queryNative } })
  return { service, queryNative }
}

const switchExclusion = "uuid not in (query L2VirtualSwitchNetwork.uuid where vSwitchType='ZNS')"
const groupExclusion = 'uuid not in (query L2PortGroupNetwork.uuid where vSwitchUuid in'

describe('public L2 network queries', () => {
  it('applies visibility before sorting and paging while keeping native inventory fields', async () => {
    const { service, queryNative } = setup()
    const ordinary = { uuid: 'flat-switch', portGroups: [{ vlanId: 10 }] }
    queryNative.mockResolvedValueOnce({ results: [{ inventories: [ordinary], total: 13 }] })

    await expect(service.query({
      start: 10, limit: 5, sortBy: 'name', replyWithCount: true
    })).resolves.toEqual({ list: [ordinary], total: 13 })

    const zql = queryNative.mock.calls[0][0]
    expect(zql).toContain(switchExclusion)
    expect(zql).toContain(groupExclusion)
    expect(zql).toContain('return with (total) order by name limit 5 offset 10')
  })

  it('intersects direct UUID and switch type filters with the exclusions', async () => {
    const { service, queryNative } = setup()
    await expect(service.query({ conditions: [
      { key: 'uuid', value: 'old-switch' },
      { key: 'vSwitchType', value: 'ZNS' }
    ] })).resolves.toEqual({ list: [], total: 0 })
    const zql = queryNative.mock.calls[0][0]
    expect(zql).toContain("uuid='old-switch'")
    expect(zql).toContain(switchExclusion)
    expect(zql).toContain(groupExclusion)
  })
})

describe('L3 creation switch candidates', () => {
  it('excludes ESX switches without requiring a cluster association on every candidate', async () => {
    const { service } = setup()
    const query = ZQL.stringify(
      await service.getL3NetworkCandidateL2Network(L2NetworkQueryType.CreateL3AllCandidate, {})
    )
    expect(query).toContain("uuid not in (query L2Network.uuid where cluster.hypervisorType='ESX')")
  })
})

describe('cluster attachment switch candidates', () => {
  it.each([
    L2NetworkQueryType.BaremetalClusterAttachableL2network,
    L2NetworkQueryType.ClusterAttachableL2network
  ])('excludes hidden networks for %s', async type => {
    const { service, queryNative } = setup()
    await service.query({
      type,
      extraConditions: [{ key: 'clusterUuid', value: 'target-cluster' }],
      conditions: [{ key: 'name', op: Op.like, value: 'switch' }],
      start: 20,
      limit: 10,
      sortBy: 'createDate',
      sortDirection: SortDirectionValidValues.asc,
      replyWithCount: true
    })

    const query = queryNative.mock.calls[0][0]
    expect(query).toContain(
      "uuid in (getapi(api='GetCandidateL2NetworksForAttachingCluster',output='inventories.uuid',clusterUuid='target-cluster'))"
    )
    expect(query).toContain("name like '%switch%'")
    expect(query).toContain('return with (total)')
    expect(query).toContain('order by createDate asc limit 10 offset 20')
    expect(query).toContain(switchExclusion)
    expect(query).toContain(groupExclusion)
  })

  it('propagates candidate query failures instead of returning an empty list', async () => {
    const { service, queryNative } = setup()
    const error = new Error('candidate query failed')
    queryNative.mockRejectedValueOnce(error)

    await expect(
      service.query({
        type: L2NetworkQueryType.BaremetalClusterAttachableL2network,
        extraConditions: [{ key: 'clusterUuid', value: 'target-cluster' }]
      })
    ).rejects.toBe(error)
  })
})
