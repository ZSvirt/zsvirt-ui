jest.mock('@/base/action-service', () => ({ ActionService: class {} }))
jest.mock('@/api/zstack/base/query-advance', () => ({ QueryAdvance: class {} }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({ ZStackApiBase: class {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class {} }))
jest.mock('@/api/zstack/base/action-advance', () => ({ ActionAdvance: class {} }))
jest.mock('dataloader', () => ({ default: jest.requireActual('dataloader') }))

import { Op } from '@/api/zstack/base/query-base'
import { QueryAction } from '@/common/model/action-query.model'
import ZQL, { ZOp } from '@/common/zql/index'

import { SharedBlockService } from './shared-block.service'

const candidate = (wwid: string, source?: string, targetIdentifier?: string) => ({
  wwid,
  uuid: `scan-${wwid}`,
  source,
  targetIdentifier
})
const lun = (wwid: string, targetField: string, targetUuid: string, state = 'Enabled') => ({
  uuid: `lun-${wwid}`,
  wwid,
  state,
  [targetField]: targetUuid
})
const response = (...inventories: object[][]) => ({
  results: inventories.map(items => ({ inventories: items }))
})
const query = (value?: string, start = 0, limit = 20): QueryAction => ({
  conditions: [
    { key: 'clusterUuid', op: Op.eq, value: 'cluster' },
    ...(value ? [{ key: 'managementStatus', op: Op.eq, value }] : [])
  ],
  start,
  limit
})

describe('SAN 候选纳管分类', () => {
  let service: SharedBlockService
  const scan = jest.fn()
  const zql = jest.fn()

  beforeEach(() => {
    service = new SharedBlockService()
    Object.assign(service, {
      getSharedBlockCandidateAction: { call: scan },
      zqlService: { call: zql }
    })
    zql.mockResolvedValue(response([], [], []))
  })
  afterEach(() => {
    jest.restoreAllMocks()
    jest.resetAllMocks()
  })

  it('混合 iSCSI、FC、NVMe 按真实库存和目标关联分类，source 和扫描 UUID 不决定纳管', async () => {
    scan.mockResolvedValue({
      results: [
        candidate('iscsi'),
        candidate('fc', 'wrong-source'),
        candidate('nvme'),
        candidate('raw'),
        candidate('source-only', 'ISCSI'),
        candidate('orphan', 'FC')
      ]
    })
    zql.mockResolvedValue(
      response(
        [lun('iscsi', 'iscsiTargetUuid', 'iqn-target')],
        [lun('fc', 'fiberChannelStorageUuid', 'fc-target')],
        [lun('nvme', 'nvmeTargetUuid', 'nqn-target')]
      )
    )

    const result = await service.candidateSharedBlockList(query())

    expect(scan).toHaveBeenCalledWith({ clusterUuid: 'cluster' })
    expect(result.total).toBe(6)
    expect(
      result.list.map(({ wwid, uuid, name, managementStatus, managedLunUuid }) => ({
        wwid,
        uuid,
        name,
        managementStatus,
        managedLunUuid
      }))
    ).toEqual(
      ['iscsi', 'fc', 'nvme', 'raw', 'source-only', 'orphan'].map((wwid, index) => ({
        wwid,
        uuid: wwid,
        name: wwid,
        managementStatus: index < 3 ? 'managed' : 'unmanaged',
        managedLunUuid: index < 3 ? `lun-${wwid}` : null
      }))
    )
  })

  it('已纳管 Disabled LUN 不进入任一可选列表，也不能降级为未纳管', async () => {
    scan.mockResolvedValue({ results: [candidate('disabled'), candidate('raw')] })
    zql.mockResolvedValue(
      response([lun('disabled', 'iscsiTargetUuid', 'target', 'Disabled')], [], [])
    )
    for (const status of [undefined, 'managed', 'unmanaged']) {
      const result = await service.candidateSharedBlockList(query(status))
      expect(result.list.map(item => item.wwid)).toEqual(status === 'managed' ? [] : ['raw'])
    }
  })

  it('分类后分页，总数只统计当前分类，WWID 排除条件仍有效', async () => {
    scan.mockResolvedValue({
      results: [
        candidate('raw-a'),
        candidate('managed'),
        candidate('raw-b'),
        candidate('excluded'),
        candidate('raw-c')
      ]
    })
    zql.mockResolvedValue(response([lun('managed', 'iscsiTargetUuid', 'target')], [], []))
    const params = query('unmanaged', 1, 1)
    params.conditions.push({ key: 'wwid', op: Op.notIn, values: ['excluded'] })
    const result = await service.candidateSharedBlockList(params)
    expect(result.total).toBe(3)
    expect(result.list.map(item => item.wwid)).toEqual(['raw-b'])
  })

  it.each([
    { op: Op.eq, value: 'other' },
    { op: Op.ne, value: 'managed' },
    { op: Op.in, values: ['managed'] },
    { op: Op.eq, value: 'managed', values: ['unmanaged'] }
  ])('拒绝非法分类条件 %j，不调用扫描接口', async condition => {
    const params = query()
    params.conditions.push({ key: 'managementStatus', ...condition })
    await expect(service.candidateSharedBlockList(params)).rejects.toThrow('managementStatus')
    expect(scan).not.toHaveBeenCalled()
  })

  it('拒绝重复分类条件', async () => {
    const params = query('managed')
    params.conditions.push({ key: 'managementStatus', op: Op.eq, value: 'unmanaged' })
    await expect(service.candidateSharedBlockList(params)).rejects.toThrow('managementStatus')
  })

  it('空候选不查询库存或目标', async () => {
    scan.mockResolvedValue({ results: [] })
    expect(await service.candidateSharedBlockList(query())).toEqual({ list: [], total: 0 })
    expect(zql).not.toHaveBeenCalled()
  })

  it('库存或目标请求失败向上传播，不返回未纳管候选', async () => {
    const error = new Error('inventory unavailable')
    scan.mockResolvedValue({ results: [candidate('raw', 'FC')] })
    zql.mockRejectedValue(error)
    await expect(service.candidateSharedBlockList(query('unmanaged'))).rejects.toBe(error)
  })

  it('不把缺失的批量库存响应当成空库存', async () => {
    scan.mockResolvedValue({ results: [candidate('raw')] })
    zql.mockResolvedValue({ results: [] })
    await expect(service.candidateSharedBlockList(query())).rejects.toThrow('inventory')
  })

  it('所有库存查询都验证对应平台目标存在，而非仅判断扫描 source', async () => {
    const stringify = jest.spyOn(ZQL, 'multStringify')
    scan.mockResolvedValue({ results: [candidate('disk', 'ISCSI')] })
    await service.candidateSharedBlockList(query())
    const queries = stringify.mock.calls.flatMap(([objects]) => objects)
    for (const [tableName, targetField, targetTable] of [
      ['IscsiLun', 'iscsiTargetUuid', 'IscsiTarget'],
      ['FiberChannelLun', 'fiberChannelStorageUuid', 'FiberChannelStorage'],
      ['NvmeLun', 'nvmeTargetUuid', 'NvmeTarget']
    ]) {
      const inventoryQuery = queries.find(object => object.tableName === tableName)
      expect(inventoryQuery?.condition[targetField]?.[ZOp.in]?.[ZOp.query]?.tableName).toBe(
        targetTable
      )
      expect(inventoryQuery?.condition).not.toHaveProperty('state')
    }
  })

  it('超过默认库存上限时仍识别最后一块纳管 LUN，并在分类后分页', async () => {
    const stringify = jest.spyOn(ZQL, 'multStringify')
    scan.mockResolvedValue({
      results: Array.from({ length: 1001 }, (_, index) => candidate(`disk-${index}`))
    })
    zql.mockImplementation(async (statement: string) =>
      response(
        [],
        [],
        statement.includes("'disk-1000'") ? [lun('disk-1000', 'nvmeTargetUuid', 'target')] : []
      )
    )
    const managed = await service.candidateSharedBlockList(query('managed', 0, 1))
    expect(managed.total).toBe(1)
    expect(managed.list).toEqual([
      expect.objectContaining({
        wwid: 'disk-1000',
        managedLunUuid: 'lun-disk-1000',
        managementStatus: 'managed'
      })
    ])
    const allWwids = stringify.mock.calls.flatMap(([objects]) =>
      objects.flatMap(object => object.condition.wwid[ZOp.in])
    )
    expect(new Set(allWwids).size).toBe(1001)
    const unmanaged = await service.candidateSharedBlockList(query('unmanaged', 999, 1))
    expect(unmanaged.total).toBe(1000)
    expect(unmanaged.list.map(item => item.wwid)).toEqual(['disk-999'])
  })

  it.each<[string, string, object]>([
    ['__IscsiServerUuids__', 'IscsiServer', { iscsiTargets: [{ iqn: 'target-id' }] }],
    ['__FiberChannelStorageUuids__', 'FiberChannelStorage', { wwnn: 'target-id' }],
    ['__NvmeTargetUuids__', 'NvmeTarget', { nqn: 'target-id' }]
  ])('保留来源入口的 %s 目标限制', async (key, tableName, target) => {
    scan.mockResolvedValue({
      results: [candidate('match', undefined, 'target-id'), candidate('other', 'FC', 'other-id')]
    })
    zql.mockResolvedValueOnce(response([target])).mockResolvedValue(response([], [], []))
    const params = query('unmanaged')
    params.conditions.push({ key: key as string, op: Op.in, values: ['selected-target'] })
    const result = await service.candidateSharedBlockList(params)
    expect(zql.mock.calls[0][0]).toContain(tableName)
    expect(result.list.map(item => item.wwid)).toEqual(['match'])
  })

  it('来源入口目标查询失败向上传播', async () => {
    const error = new Error('target unavailable')
    scan.mockResolvedValue({ results: [candidate('disk', 'FC', 'wwnn')] })
    zql.mockRejectedValue(error)
    const params = query()
    params.conditions.push({ key: '__FiberChannelStorageUuids__', op: Op.in, values: ['target'] })
    await expect(service.candidateSharedBlockList(params)).rejects.toBe(error)
  })
})
