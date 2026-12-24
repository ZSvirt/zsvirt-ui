jest.mock('@/base/action-service', () => ({ ActionService: class {} }))
jest.mock('@/api/zstack/base/query-advance', () => ({ QueryAdvance: class {} }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({ ZStackApiBase: class {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class {} }))
jest.mock('@/api/zstack/base/action-advance', () => ({ ActionAdvance: class {} }))
jest.mock('dataloader', () => ({ default: jest.requireActual('dataloader') }))

import { Op } from '@/api/zstack/base/query-base'

import { SharedBlockService } from './shared-block.service'

const storage = (uuid: string, ...diskUuids: string[]) => ({
  uuid,
  status: 'Connected',
  sharedBlocks: diskUuids.map(diskUuid => ({ diskUuid, totalCapacity: 1024, vendor: 'test' }))
})

describe('注册存储候选过滤', () => {
  let service: SharedBlockService
  const discover = jest.fn()
  const query = jest.fn()

  beforeEach(() => {
    service = new SharedBlockService()
    Object.assign(service, {
      discoverStrangePrimaryStorageAction: { call: discover },
      querySharedBlockAction: { call: query },
      _getLunSource: jest.fn(async (disks: string[]) => disks.map(() => 'ISCSI'))
    })
    query.mockResolvedValue({ total: 0 })
  })
  afterEach(() => jest.resetAllMocks())

  it('排除已纳管及部分占用的整组 VG，保留同 UUID 克隆和未纳管存储', async () => {
    const clone = storage('vg', 'clone-disk')
    discover.mockResolvedValue({
      inventories: [storage('vg', 'owned'), storage('partial', 'free', 'owned'), clone],
      resetVgUuidRequiredUuids: ['vg']
    })
    query.mockResolvedValueOnce({ total: 1 }).mockResolvedValueOnce({ total: 1 })

    const result = await service.getSharedBlockGroupLuns('detached-cluster')

    expect(query).toHaveBeenNthCalledWith(2, {
      count: true,
      conditions: [{ key: 'diskUuid', op: Op.in, values: ['free', 'owned'] }]
    })
    expect(result).toEqual({
      lunInfos: [
        {
          vgUuid: 'vg',
          status: 'Connected',
          sharedBlocks: [{ ...clone.sharedBlocks[0], source: 'ISCSI' }]
        }
      ],
      resetVgUuidRequiredUuids: ['vg']
    })
    expect(clone.sharedBlocks[0]).not.toHaveProperty('source')
  })

  it('删除纳管记录后可重新注册，计数不受列表分页限制', async () => {
    const disks = Array.from({ length: 101 }, (_, index) => `disk-${index}`)
    discover.mockResolvedValue({ inventories: [storage('vg', ...disks)] })
    query.mockResolvedValueOnce({ total: 101 })
    expect((await service.getSharedBlockGroupLuns('cluster')).lunInfos).toEqual([])
    expect((await service.getSharedBlockGroupLuns('cluster')).lunInfos).toHaveLength(1)
    expect(query).toHaveBeenCalledTimes(2)
  })

  it('没有候选时不查询占用', async () => {
    discover.mockResolvedValue({ inventories: [] })
    expect((await service.getSharedBlockGroupLuns('cluster')).lunInfos).toEqual([])
    expect(query).not.toHaveBeenCalled()
  })

  it('占用查询失败时抛出原错误', async () => {
    const error = new Error('query failed')
    discover.mockResolvedValue({ inventories: [storage('vg', 'disk')] })
    query.mockRejectedValue(error)
    await expect(service.getSharedBlockGroupLuns('cluster')).rejects.toBe(error)
  })

  it('权限包装返回空列表但没有计数时，不视为未占用', async () => {
    discover.mockResolvedValue({ inventories: [storage('vg', 'disk')] })
    query.mockResolvedValue({ inventories: [] })
    await expect(service.getSharedBlockGroupLuns('cluster')).rejects.toThrow('invalid count')
  })

  it('无效磁盘标识不能进入占用查询', async () => {
    discover.mockResolvedValue({ inventories: [storage('vg', '')] })
    await expect(service.getSharedBlockGroupLuns('cluster')).rejects.toThrow('invalid disk UUID')
    expect(query).not.toHaveBeenCalled()
  })
})
