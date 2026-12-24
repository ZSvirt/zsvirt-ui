jest.mock('uuid', () => ({ v4: () => 'test-uuid' }))
jest.mock('node-cron', () => ({ schedule: jest.fn() }))
jest.mock('dataloader', () => ({ __esModule: true, default: jest.requireActual('dataloader') }))
jest.mock('@nestjs/sequelize', () => ({ InjectModel: () => () => undefined }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({ ZStackApiBase: class {} }))
jest.mock('@/common/trans/zs-http-service/zs-http-service.service', () => ({
  ZsHttpService: class {}
}))
jest.mock('@/base/action-service', () => ({ ActionService: class {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class {} }))

import { buildSchema, graphql } from 'graphql'

import { Op } from '@/api/zstack/base/query-base'
import type { QueryParam } from '@/api/zstack/base/query-base'
import { ZQLAction } from '@/common/zql'

import { HostQueryService } from './host-query.service'

function createService() {
  const service = new HostQueryService()
  const call = jest.fn().mockResolvedValue({ results: [{ inventories: [], total: 0 }] })
  Object.assign(service, { zqlService: { call } })
  return { service, call }
}

const networkCondition = (values: unknown[]) => ({ key: 'vmL3NetworkUuids', op: Op.in, values })

function mockCandidateQueries(visibleL3Uuids: string[]) {
  const { service, call } = createService()
  call.mockImplementation(async (zql: string) => {
    if (zql.startsWith('query L3Network.uuid where ')) {
      return { results: [{ inventories: visibleL3Uuids.map(uuid => ({ uuid })) }] }
    }
    if (zql.startsWith('query Host ')) {
      return { results: [{ inventories: [{ uuid: 'host-1' }], total: 1 }] }
    }
    if (zql.startsWith('count Host ')) return { results: [{ total: 1 }] }
    return { results: [{ inventories: [], total: 0 }] }
  })
  return { service, call }
}

function expectL3VisibilityQuery(call: jest.Mock, uuids: string[]) {
  expect(call).toHaveBeenNthCalledWith(
    1,
    expect.stringContaining(`uuid in (${uuids.map(id => `'${id}'`).join(',')})`),
    { throwOnPermissionDenied: true }
  )
  expect(call.mock.calls[0][0]).toContain(
    "uuid not in (query PortGroup.uuid where vSwitch.vSwitchType='ZNS')"
  )
}

describe('host candidates for all selected VM networks', () => {
  it.each([ZQLAction.QUERY, ZQLAction.COUNT])(
    'intersects each network before pagination for %s',
    async action => {
      const { service, call } = mockCandidateQueries(['flat-1', 'geneve-1', 'vlan-1'])
      const result = await service.query(
        {
          conditions: [
            { key: 'zoneUuid', value: 'zone-1' },
            { key: 'state', value: 'Enabled' },
            networkCondition(['flat-1', 'geneve-1', 'vlan-1', 'flat-1'])
          ],
          limit: 20,
          start: 20
        },
        action
      )

      expect(result).toEqual({
        list: action === ZQLAction.COUNT ? [] : [{ uuid: 'host-1' }],
        total: 1
      })
      expectL3VisibilityQuery(call, ['flat-1', 'geneve-1', 'vlan-1'])
      const zql = call.mock.calls[1][0] as string
      for (const uuid of ['flat-1', 'geneve-1', 'vlan-1']) {
        expect(zql).toContain(`query L3Network.l2NetworkUuid where uuid='${uuid}'`)
      }
      expect(zql).not.toContain('ZnsTransportZoneHostRef')
      expect(zql.match(/query L2NetworkHostRef.hostUuid/g)).toHaveLength(3)
      expect(zql).toContain("zoneUuid='zone-1'")
      expect(zql).toContain("state='Enabled'")
      expect(zql).toContain('limit 20 offset 20')
      expect(zql).not.toContain('vmL3NetworkUuids')
      expect(zql).not.toContain(' or ')
    }
  )

  it('uses host filters when the selected L3 is visible but its parent network is not', async () => {
    const { service, call } = mockCandidateQueries(['child-only-l3'])

    await expect(
      service.query({
        conditions: [
          { key: 'clusterUuid', value: 'cluster-1' },
          networkCondition(['child-only-l3'])
        ]
      })
    ).resolves.toEqual({ list: [{ uuid: 'host-1' }], total: 1 })

    expectL3VisibilityQuery(call, ['child-only-l3'])
    expect(call).toHaveBeenCalledTimes(2)
    expect(call.mock.calls[1][0]).toContain(
      "query L3Network.l2NetworkUuid where uuid='child-only-l3'"
    )
    expect(call.mock.calls[1][0]).toContain("clusterUuid='cluster-1'")
  })

  it.each([
    [ZQLAction.QUERY, 'hidden-l3'],
    [ZQLAction.QUERY, 'unknown-l3'],
    [ZQLAction.COUNT, 'hidden-l3'],
    [ZQLAction.COUNT, 'unknown-l3'],
    [ZQLAction.QUERY, 'hidden-zns-port-group']
  ])('returns no candidates for %s when %s is not visible', async (action, missingL3) => {
    const { service, call } = mockCandidateQueries(['visible-l3'])

    await expect(
      service.query({ conditions: [networkCondition(['visible-l3', missingL3])] }, action)
    ).resolves.toEqual({ list: [], total: 0 })

    expectL3VisibilityQuery(call, ['visible-l3', missingL3])
    expect(call).toHaveBeenCalledTimes(1)
  })

  it.each([{ value: ["bad'uuid"] }, { value: [42] }, { value: [null] }])(
    'rejects invalid network UUIDs: %j',
    async ({ value }) => {
      const { service, call } = createService()
      await expect(service.query({ conditions: [networkCondition(value)] })).rejects.toThrow(
        'Invalid VM network scope'
      )
      expect(call).not.toHaveBeenCalled()
    }
  )

  describe('host list and count in the same GraphQL operation', () => {
    const schema = buildSchema(`
      input Condition { key: String, op: String, value: String, values: [String] }
      type Host { uuid: String! }
      type HostQueryResp { list: [Host!]!, total: Int! }
      type Query {
        hostList(conditions: [Condition!], limit: Int, start: Int): HostQueryResp!
        countHostList(conditions: [Condition!], limit: Int, start: Int): HostQueryResp!
      }
    `)
    const list =
      'hostList(conditions: $conditions, limit: 1, start: $start) { list { uuid } total }'
    const count = 'countHostList(conditions: $conditions) { total }'

    it.each([
      { name: 'shared variable, list first', fields: `${list} ${count}`, start: 0 },
      { name: 'shared variable, count first', fields: `${count} ${list}`, start: 0 },
      { name: 'shared variable, past the last candidate', fields: `${list} ${count}`, start: 1 },
      {
        name: 'independent variables',
        fields: `${list} ${count.replace('$conditions', '$countConditions')}`,
        start: 0,
        independent: true
      }
    ])('keeps both query results network-scoped: $name', async ({ fields, start, independent }) => {
      const { service, call } = createService()
      call.mockImplementation(async (zql: string) => {
        if (zql.startsWith('query L3Network.uuid where ')) {
          return { results: [{ inventories: [{ uuid: 'geneve-1' }] }] }
        }

        const scoped = zql.includes("query L3Network.l2NetworkUuid where uuid='geneve-1'")
        const total = scoped ? 1 : 2
        if (zql.startsWith('count Host ')) return { results: [{ total }] }

        const uuid = scoped ? 'ready-host' : 'unprepared-host'
        const inventories = scoped && zql.includes('offset 1') ? [] : [{ uuid }]
        return { results: [{ inventories, total }] }
      })

      const conditions = [
        { key: 'state', op: Op.eq, value: 'Enabled' },
        networkCondition(['geneve-1'])
      ]
      const { data, errors } = await graphql({
        schema,
        source: `query ($conditions: [Condition!]!, $start: Int!${
          independent ? ', $countConditions: [Condition!]!' : ''
        }) { ${fields} }`,
        rootValue: {
          hostList: (args: QueryParam) => service.query(args),
          countHostList: (args: QueryParam) => service.query(args, ZQLAction.COUNT)
        },
        variableValues: { conditions, countConditions: conditions, start }
      })

      expect(errors).toBeUndefined()
      expect(data).toEqual({
        hostList: { list: start === 0 ? [{ uuid: 'ready-host' }] : [], total: 1 },
        countHostList: { total: 1 }
      })
    })
  })

  it('does not constrain hosts without selected networks', async () => {
    const { service, call } = createService()
    await service.query({ conditions: [networkCondition([])] })
    expect(call).toHaveBeenCalledTimes(1)
    expect(call.mock.calls[0][0]).toMatch(/^query Host\b/)
    expect(call.mock.calls[0][0]).not.toContain('vmL3NetworkUuids')
    expect(call.mock.calls[0][0]).not.toContain('ZnsTransportZoneHostRef')
  })

  it('propagates L3 visibility query errors without querying Host', async () => {
    const { service, call } = mockCandidateQueries([])
    const error = new Error('management node unavailable')
    call.mockImplementation(async (zql: string) => {
      if (zql.startsWith('query L3Network.uuid where ')) throw error
      return { results: [{ inventories: [{ uuid: 'host-1' }], total: 1 }] }
    })

    await expect(service.query({ conditions: [networkCondition(['zns-1'])] })).rejects.toBe(error)
    expectL3VisibilityQuery(call, ['zns-1'])
    expect(call).toHaveBeenCalledTimes(1)
  })

  it('propagates host query errors after validating L3 visibility', async () => {
    const { service, call } = mockCandidateQueries(['zns-1'])
    const error = new Error('management node unavailable')
    call.mockResolvedValueOnce({ results: [{ inventories: [{ uuid: 'zns-1' }] }] })
    call.mockRejectedValueOnce(error)

    await expect(service.query({ conditions: [networkCondition(['zns-1'])] })).rejects.toBe(error)
    expect(call).toHaveBeenCalledTimes(2)
  })
})
