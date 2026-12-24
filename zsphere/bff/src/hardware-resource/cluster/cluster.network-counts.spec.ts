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

import { QueryL3NetworkService } from '@/network-resource/l3-network/query/query.service'

import { Cluster } from './cluster.model'
import { ClusterResolver } from './cluster.resolver'
import { ClusterService } from './cluster.service'

function createResolver() {
  const call = jest.fn().mockResolvedValue({ results: [{ total: 3 }] })
  const clusterService = new ClusterService()
  const queryL3NetworkService = new QueryL3NetworkService()
  Object.assign(clusterService, { zqlService: { call } })
  Object.assign(queryL3NetworkService, { zqlService: { call } })
  const resolver = new ClusterResolver()
  Object.assign(resolver, { clusterService, queryL3NetworkService })
  const cluster = Object.assign(new Cluster(), { uuid: 'cluster-1' })
  return { resolver, clusterService, cluster, call }
}

describe('cluster network badge counts', () => {
  it('counts only non-ZNS switches attached to the cluster, excluding port groups', async () => {
    const { resolver, cluster, call } = createResolver()

    await expect(resolver.l2NetworkCount(cluster)).resolves.toBe(3)

    expect(call).toHaveBeenCalledWith(
      "count L2Network where cluster.uuid='cluster-1' and type!='portGroup' and vSwitchType!='ZNS'"
    )
  })

  it('preserves additional L2 filters alongside cluster scope and ZNS exclusion', async () => {
    const { clusterService, call } = createResolver()

    await expect(
      clusterService.getCount('cluster-1', 'L2Network', { state: 'Enabled' })
    ).resolves.toBe(3)

    expect(call).toHaveBeenCalledWith(
      "count L2Network where cluster.uuid='cluster-1' and type!='portGroup' and vSwitchType!='ZNS' and state='Enabled'"
    )
  })

  it('counts cluster-attached L3 networks without ZNS distributed port groups', async () => {
    const { resolver, cluster, call } = createResolver()

    await expect(resolver.l3NetworkCount(cluster)).resolves.toBe(3)

    const zql = call.mock.calls[0][0] as string
    expect(zql).toMatch(/^count L3Network where /)
    expect(zql).toContain(
      "l2NetworkUuid in (query L2NetworkClusterRef.l2NetworkUuid where clusterUuid='cluster-1')"
    )
    expect(zql).toContain("uuid not in (query PortGroup.uuid where vSwitch.vSwitchType='ZNS')")
    expect(zql).not.toContain('znsVmNetworkKind')
    expect(zql).not.toContain('ZnsTransportZoneHostRef')
  })

  it.each([
    ['PrimaryStorage', "cluster.uuid='cluster-1'"],
    ['Host', "clusterUuid='cluster-1'"],
    ['Volume', "primaryStorage.cluster.uuid='cluster-1' and type='Data'"],
    ['VmInstance', "clusterUuid='cluster-1' and type='UserVm'"]
  ] as const)('preserves the existing %s count restrictions', async (type, scope) => {
    const { clusterService, call } = createResolver()

    await expect(clusterService.getCount('cluster-1', type)).resolves.toBe(3)

    const zql = call.mock.calls[0][0] as string
    expect(zql).toContain(`count ${type} where ${scope}`)
    expect(zql).not.toContain('ZNS')
    expect(zql).not.toContain('PortGroup')
    if (type === 'VmInstance') {
      expect(zql).toContain('uuid not in (query templatedVminstance.uuid)')
      expect(zql).toContain('uuid not in (query templatedVminstanceCache.cacheVmInstanceUuid)')
    }
  })

  it.each(['l2NetworkCount', 'l3NetworkCount'] as const)(
    'returns zero for an empty %s result',
    async field => {
      const { resolver, cluster, call } = createResolver()
      call.mockResolvedValue({ results: [] })

      await expect(resolver[field](cluster)).resolves.toBe(0)
    }
  )

  it.each(['l2NetworkCount', 'l3NetworkCount'] as const)(
    'propagates backend failures from %s',
    async field => {
      const { resolver, cluster, call } = createResolver()
      const failure = new Error('Network count query failed')
      call.mockRejectedValue(failure)

      await expect(resolver[field](cluster)).rejects.toBe(failure)
    }
  )
})
