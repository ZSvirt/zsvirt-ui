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
import { SortDirectionValidValues } from '@/common/model/action-query.model'

import { QueryVmNicArgs, VmNicQueryType } from '../vm-nic.model'
import { QueryVmNicService } from './query.service'

const znsExclusion = "l3NetworkUuid not in (query PortGroup.uuid where vSwitch.vSwitchType='ZNS')"

function createService() {
  const service = new QueryVmNicService()
  const call = jest.fn().mockResolvedValue({ results: [{ inventories: [], total: 0 }] })
  const querySwitches = jest.fn().mockResolvedValue([
    { uuid: 'overlay-switch', portGroups: [{ uuid: 'overlay-pg' }] },
    { uuid: 'vlan-switch', portGroups: [{ uuid: 'vlan-pg' }] }
  ])
  Object.assign(service, {
    zqlService: { call },
    znsVirtualSwitchQueryService: { query: querySwitches }
  })
  return { service, call, querySwitches }
}

function candidateQuery(): QueryVmNicArgs {
  return {
    type: VmNicQueryType.CandidateVmNicForSecurityGroup,
    conditions: [
      { key: 'vmInstance.state', op: Op.in, values: ['Running', 'Stopped'] },
      { key: 'vmInstance.type', value: 'UserVm' },
      { key: 'type', op: Op.ne, value: 'VF' }
    ],
    extraConditions: [{ key: 'securityGroupUuid', value: 'sg-1' }],
    limit: 20,
    start: 20,
    sortBy: 'internalName',
    sortDirection: SortDirectionValidValues.asc
  }
}

describe('security-group NIC candidates', () => {
  it.each([false, true])(
    'excludes both ZNS network kinds before pagination (count: %s)',
    async isCount => {
      const { service, call } = createService()

      await service.query(candidateQuery(), isCount)

      const zql = call.mock.calls[0][0] as string
      expect(zql).toContain(znsExclusion)
      expect(zql).toContain(
        "getapi(api='GetCandidateVmNicForSecurityGroup',output='inventories.uuid',securityGroupUuid='sg-1')"
      )
      expect(zql).toContain('vmInstanceUuid not in (query TemplatedVmInstance.uuid)')
      expect(zql).toContain(
        'vmInstanceUuid not in (query TemplatedVmInstanceCache.cacheVmInstanceUuid)'
      )
      expect(zql).toContain("vmInstance.state in ('Running','Stopped')")
      expect(zql).toContain("vmInstance.type='UserVm'")
      expect(zql).toContain("type!='VF'")
      expect(zql).toContain('order by internalName asc limit 20 offset 20')
      expect(zql).toMatch(isCount ? /^count VmNic / : /^query VmNic /)
    }
  )

  it('intersects a specified port-group scope and search with the ZNS exclusion', async () => {
    const { service, call } = createService()
    const query = candidateQuery()
    query.conditions.push(
      { key: 'usedIp.l3NetworkUuid', op: Op.in, values: ['flat-pg', 'overlay-pg'] },
      { key: 'internalName', op: Op.like, value: 'vnic' }
    )

    await service.query(query)

    const zql = call.mock.calls[0][0] as string
    expect(zql).toContain(znsExclusion)
    expect(zql).toContain("usedIp.l3NetworkUuid in ('flat-pg','overlay-pg')")
    expect(zql).toContain("internalName like '%vnic%'")
  })

  it('excludes ZNS NICs even when the account cannot see their parent switch', async () => {
    const { service, call, querySwitches } = createService()
    querySwitches.mockResolvedValue([])

    await service.query(candidateQuery())

    expect(call.mock.calls[0][0]).toContain(znsExclusion)
    expect(querySwitches).not.toHaveBeenCalled()
  })

  it.each([undefined, VmNicQueryType.VmNicInSecurityGroup])(
    'leaves ordinary and already-bound NIC queries unchanged (%s)',
    async type => {
      const { service, call, querySwitches } = createService()
      await service.query({ ...candidateQuery(), type })

      expect(querySwitches).not.toHaveBeenCalled()
      expect(call.mock.calls[0][0]).not.toContain('l3NetworkUuid not in')
    }
  )

  it('propagates a candidate query failure instead of exposing unfiltered NICs', async () => {
    const { service, call } = createService()
    const failure = new Error('NIC candidate query unavailable')
    call.mockRejectedValue(failure)

    await expect(service.query(candidateQuery())).rejects.toBe(failure)
  })
})
