jest.mock('@/api/zstack/base/query-base', () => ({
  extractAndRemoveExtraCondition: jest.fn((conditions, keys) => {
    const extraConditionMap = Object.create(null)
    const remainingConditions = conditions.filter(condition => {
      if (!keys.includes(condition.key)) {
        return true
      }
      extraConditionMap[condition.key] = condition
      return false
    })
    return [remainingConditions, extraConditionMap]
  }),
  Op: {
    eq: 'eq',
    ne: 'ne',
    gte: 'gte',
    gt: 'gt',
    lte: 'lte',
    lt: 'lt',
    like: 'like',
    notLike: 'notLike',
    exactLike: 'exactLike',
    exactNotLike: 'notExactLike',
    is: 'is',
    not: 'not',
    in: 'in',
    notIn: 'notIn',
    has: 'has',
    notHas: 'notHas',
    query: 'query',
    getapi: 'getapi',
    and: 'and',
    or: 'or'
  }
}))

jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/api/zstack/GetVolumeSnapshotSizeAction', () => ({
  GetVolumeSnapshotSizeAction: class GetVolumeSnapshotSizeAction {}
}))

jest.mock('@/api/zstack/GetVolumeSnapshotGroupTreeAction', () => ({
  GetVolumeSnapshotGroupTreeAction: class GetVolumeSnapshotGroupTreeAction {}
}))

jest.mock('@/api/zstack/QueryVolumeSnapshotTreeAction', () => ({
  QueryVolumeSnapshotTreeAction: class QueryVolumeSnapshotTreeAction {}
}))

jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: {
    stringify: jest.fn(query => JSON.stringify(query)),
    multStringify: jest.fn(queries => JSON.stringify(queries))
  },
  QueryConditionTranslator: {
    translate: jest.fn((conditions = [], extraConditions = {}) => {
      const translated = conditions.map(condition => ({
        [condition.key]: { [condition.op ?? 'eq']: condition.value ?? condition.values }
      }))
      if (Object.keys(extraConditions).length > 0) {
        translated.push(extraConditions)
      }
      return translated.length > 0 ? { and: translated } : {}
    })
  },
  ZOp: {
    and: 'and',
    or: 'or',
    in: 'in',
    query: 'query',
    like: 'like',
    not: 'not'
  },
  ZQLAction: { QUERY: 'query', COUNT: 'count', SUM: 'sum' }
}))

jest.mock('../resource-snapshot.model', () => ({
  SnapshotFormat: { qcow2: 'qcow2', raw: 'raw' },
  SnapshotGroupType: { Hypervisor: 'Hypervisor', Storage: 'Storage' },
  SnapshotQueryType: { VM: 'VM', VOLUME: 'VOLUME', BareMetal2: 'BareMetal2' }
}))

import { ZSVResourceSnapshotQueryService } from './zsv-snapshot-query.service'

describe('ZSVResourceSnapshotQueryService.queryListGroupByVolume', () => {
  function createQueryService(responses: unknown[]) {
    const call = jest.fn()
    responses.forEach(response => {
      if (response instanceof Error) {
        call.mockRejectedValueOnce(response)
      } else {
        call.mockResolvedValueOnce(response)
      }
    })
    const service = new ZSVResourceSnapshotQueryService()
    Object.assign(service, { zqlService: { call } })
    return { service, call }
  }

  it('uses snapshot groups as VM candidates and fills a missing Root snapshot size with zero', async () => {
    const { service, call } = createQueryService([
      {
        results: [
          {
            inventoryCounts: [
              [{ vmInstanceUuid: 'vm-incomplete' }, 2],
              [{ vmInstanceUuid: 'vm-complete' }, 1]
            ]
          },
          { total: 2 }
        ]
      },
      {
        results: [
          {
            inventories: [
              { uuid: 'vm-incomplete', rootVolumeUuid: 'root-incomplete', name: 'incomplete' },
              { uuid: 'vm-complete', rootVolumeUuid: 'root-complete', name: 'complete' }
            ]
          }
        ]
      },
      { results: [{ inventories: [['root-complete', 4096]] }] }
    ])

    await expect(
      service.queryListGroupByVolume({
        conditions: [{ key: '__search__', value: 'vm' }],
        sortBy: 'count',
        sortDirection: 'desc',
        start: 0,
        limit: 20
      } as never)
    ).resolves.toEqual({
      total: 2,
      list: [
        {
          volumeUuid: 'root-incomplete',
          count: 2,
          size: 0,
          vm: expect.objectContaining({ uuid: 'vm-incomplete' })
        },
        {
          volumeUuid: 'root-complete',
          count: 1,
          size: 4096,
          vm: expect.objectContaining({ uuid: 'vm-complete' })
        }
      ]
    })

    const [groupQuery, totalQuery] = JSON.parse(call.mock.calls[0][0])
    expect(groupQuery).toMatchObject({
      action: 'count',
      tableName: 'volumeSnapshotGroup',
      groupBy: 'vmInstanceUuid',
      orderBy: 'groupCount',
      orderDirection: 'desc',
      limit: 20,
      offset: 0
    })
    const ActualZQL = jest.requireActual('@/common/zql/zqlBuilder').default
    const serializedGroupQuery = ActualZQL.stringify(groupQuery)
    expect(serializedGroupQuery).toContain("name like '%vm%'")
    expect(serializedGroupQuery).toContain("uuid='vm'")
    expect(serializedGroupQuery).not.toContain("name like '%%vm%%'")
    expect(serializedGroupQuery).toContain('templatedVmInstance')
    expect(serializedGroupQuery).toContain('templatedVmInstanceCache')
    expect(totalQuery).toMatchObject({ action: 'count', tableName: 'vmInstance' })

    expect(JSON.parse(call.mock.calls[1][0])).toMatchObject({
      tableName: 'vmInstance',
      condition: { uuid: { in: ['vm-incomplete', 'vm-complete'] } }
    })
    const sizeQuery = JSON.parse(call.mock.calls[2][0])
    expect(sizeQuery).toMatchObject({
      action: 'sum',
      tableName: 'volumeSnapshot',
      fields: ['size'],
      sumBy: 'volumeUuid'
    })
    expect(sizeQuery.condition.and).toEqual(
      expect.arrayContaining([
        { volumeType: 'Root' },
        { 'group.uuid': { not: null } },
        { volumeUuid: { in: ['root-incomplete', 'root-complete'] } }
      ])
    )
  })

  it('sorts by supplemented size before applying pagination and retains zero-size VMs', async () => {
    const { service, call } = createQueryService([
      {
        results: [
          {
            inventoryCounts: [
              [{ vmInstanceUuid: 'vm-small' }, 4],
              [{ vmInstanceUuid: 'vm-zero' }, 3],
              [{ vmInstanceUuid: 'vm-large' }, 1]
            ]
          },
          { total: 3 }
        ]
      },
      {
        results: [
          {
            inventories: [
              { uuid: 'vm-small', rootVolumeUuid: 'root-small' },
              { uuid: 'vm-zero', rootVolumeUuid: 'root-zero' },
              { uuid: 'vm-large', rootVolumeUuid: 'root-large' }
            ]
          }
        ]
      },
      {
        results: [
          {
            inventories: [
              ['root-small', 10],
              ['root-large', 30]
            ]
          }
        ]
      }
    ])

    const result = await service.queryListGroupByVolume({
      conditions: [],
      sortBy: 'size',
      sortDirection: 'desc',
      start: 1,
      limit: 2
    } as never)

    expect(result.total).toBe(3)
    expect(result.list.map(row => [row.vm.uuid, row.size])).toEqual([
      ['vm-small', 10],
      ['vm-zero', 0]
    ])
    const [groupQuery] = JSON.parse(call.mock.calls[0][0])
    expect(groupQuery).not.toHaveProperty('limit')
    expect(groupQuery).not.toHaveProperty('offset')
  })

  it('returns an empty page without issuing VM or size queries', async () => {
    const { service, call } = createQueryService([
      { results: [{ inventoryCounts: [] }, { total: 0 }] }
    ])

    await expect(
      service.queryListGroupByVolume({ conditions: [], sortBy: 'count' } as never)
    ).resolves.toEqual({ list: [], total: 0 })
    expect(call).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['snapshot group', [new Error('snapshot group query failed')]],
    [
      'VM',
      [
        {
          results: [{ inventoryCounts: [[{ vmInstanceUuid: 'vm-1' }, 1]] }, { total: 1 }]
        },
        new Error('VM query failed')
      ]
    ],
    [
      'Root snapshot size',
      [
        {
          results: [{ inventoryCounts: [[{ vmInstanceUuid: 'vm-1' }, 1]] }, { total: 1 }]
        },
        { results: [{ inventories: [{ uuid: 'vm-1', rootVolumeUuid: 'root-1' }] }] },
        new Error('snapshot size query failed')
      ]
    ]
  ])('propagates the %s query failure', async (_label, responses) => {
    const { service } = createQueryService(responses)
    const failure = responses.find(response => response instanceof Error)

    await expect(
      service.queryListGroupByVolume({ conditions: [], sortBy: 'count' } as never)
    ).rejects.toBe(failure)
  })
})
