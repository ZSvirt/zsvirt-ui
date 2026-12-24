import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException
} from '@nestjs/common'

jest.mock('@/api/zstack/base/query-base', () => ({
  extractAndRemoveExtraCondition: jest.fn(),
  Op: { eq: 'eq' }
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
  default: {},
  QueryConditionTranslator: { translate: jest.fn() },
  ZOp: {},
  ZQLAction: {}
}))

jest.mock('../resource-snapshot.model', () => ({
  SnapshotFormat: { qcow2: 'qcow2', raw: 'raw' },
  SnapshotGroupType: { Hypervisor: 'Hypervisor', Storage: 'Storage' },
  SnapshotQueryType: { VM: 'VM', VOLUME: 'VOLUME', BareMetal2: 'BareMetal2' }
}))

import { ZSVResourceSnapshotQueryService } from './zsv-snapshot-query.service'

function createTreeResult(uuid: string) {
  return {
    inventories: [
      {
        uuid,
        current: true,
        incomplete: false,
        refs: [],
        children: []
      }
    ]
  }
}

function createService(call: (params: { vmInstanceUuid: string }) => Promise<unknown>) {
  const service = new ZSVResourceSnapshotQueryService()
  Object.assign(service, {
    getVolumeSnapshotGroupTreeAction: { call }
  })
  return service
}

describe('ZSVResourceSnapshotQueryService.getVolumeSnapshotGroupTree', () => {
  it('trims vmInstanceUuid and calls the generated action exactly once', async () => {
    const call = jest.fn().mockResolvedValue(createTreeResult('group-1'))
    const service = createService(call)

    await expect(service.getVolumeSnapshotGroupTree(' vm-1 ')).resolves.toEqual({
      rootUuids: ['group-1'],
      nodes: [
        expect.objectContaining({
          uuid: 'group-1',
          current: true,
          incomplete: false
        })
      ]
    })
    expect(call).toHaveBeenCalledTimes(1)
    expect(call).toHaveBeenCalledWith({ vmInstanceUuid: 'vm-1' })
  })

  it('rejects an empty vmInstanceUuid before calling the backend', async () => {
    const call = jest.fn().mockResolvedValue(createTreeResult('group-1'))
    const service = createService(call)

    await expect(service.getVolumeSnapshotGroupTree('   ')).rejects.toBeInstanceOf(
      BadRequestException
    )
    expect(call).not.toHaveBeenCalled()
  })

  it('propagates backend errors unchanged', async () => {
    const backendError = new Error('backend unavailable')
    const call = jest.fn().mockRejectedValue(backendError)
    const service = createService(call)

    await expect(service.getVolumeSnapshotGroupTree('vm-1')).rejects.toBe(backendError)
  })

  it('logs a mapper contract error without returning an empty tree', async () => {
    const call = jest.fn().mockResolvedValue({
      inventories: [{ uuid: 'group-1', incomplete: false, refs: [], children: [] }]
    })
    const service = createService(call)
    const error = jest.fn()
    Object.assign(service, { logger: { error } })

    await expect(service.getVolumeSnapshotGroupTree('vm-1')).rejects.toBeInstanceOf(
      InternalServerErrorException
    )
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('volumeSnapshotGroupTree.responseContractViolation')
    )
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"vmInstanceUuid":"vm-1"'))
    expect(error).toHaveBeenCalledWith(expect.stringContaining('current'))
  })

  it('keeps concurrent requests isolated', async () => {
    const call = jest.fn(async ({ vmInstanceUuid }: { vmInstanceUuid: string }) =>
      createTreeResult(`group-${vmInstanceUuid}`)
    )
    const service = createService(call)

    await expect(
      Promise.all([
        service.getVolumeSnapshotGroupTree('vm-a'),
        service.getVolumeSnapshotGroupTree('vm-b')
      ])
    ).resolves.toEqual([
      expect.objectContaining({ rootUuids: ['group-vm-a'] }),
      expect.objectContaining({ rootUuids: ['group-vm-b'] })
    ])
    expect(call).toHaveBeenNthCalledWith(1, { vmInstanceUuid: 'vm-a' })
    expect(call).toHaveBeenNthCalledWith(2, { vmInstanceUuid: 'vm-b' })
  })
})

describe('ZSVResourceSnapshotQueryService.queryGroupDetail', () => {
  const emptyResult = { list: [], total: 0 }

  it('returns a directly visible group without fetching its tree', async () => {
    const call = jest.fn()
    const service = createService(call)
    const group = { uuid: 'group-1', vmInstanceUuid: 'vm-1' }
    const queryGroupList = jest
      .spyOn(service, 'queryGroupList')
      .mockResolvedValue({ list: [group], total: 1 })

    await expect(service.queryGroupDetail('group-1')).resolves.toBe(group)
    expect(queryGroupList).toHaveBeenCalledWith({
      conditions: [{ key: 'uuid', value: 'group-1' }]
    })
    expect(call).not.toHaveBeenCalled()
  })

  it('loads the selected descendant from the shared VM tree when ZQL returns no group', async () => {
    const refs = [
      { volumeSnapshotUuid: 'snapshot-1', snapshotDeleted: false, snapshot: { size: 10 } },
      { volumeSnapshotUuid: 'deleted-snapshot', snapshotDeleted: true }
    ]
    const group = {
      uuid: 'group-1',
      vmInstanceUuid: 'vm-1',
      name: 'Shared snapshot',
      description: 'Snapshot description',
      createDate: '2026-11-16 18:28:19',
      lastOpDate: '2026-11-16 18:28:19',
      incomplete: true
    }
    const call = jest.fn().mockResolvedValue({
      inventories: [{ uuid: 'parent', children: [{ ...group, refs }] }]
    })
    const service = createService(call)
    const queryGroupList = jest.spyOn(service, 'queryGroupList').mockResolvedValue(emptyResult)

    await expect(service.queryGroupDetail('group-1', 'vm-1')).resolves.toEqual({
      ...group,
      snapshotCount: '2',
      volumeSnapshotRefs: refs,
      totalSize: 10
    })
    expect(queryGroupList).toHaveBeenCalledWith({
      conditions: [
        { key: 'uuid', value: 'group-1' },
        { key: 'vmInstanceUuid', value: 'vm-1' }
      ]
    })
    expect(call).toHaveBeenCalledTimes(1)
    expect(call).toHaveBeenCalledWith({ vmInstanceUuid: 'vm-1' })
  })

  it('rejects a group that is outside the requested VM tree', async () => {
    const call = jest.fn().mockResolvedValue({
      inventories: [{ uuid: 'group-1', vmInstanceUuid: 'other-vm' }]
    })
    const service = createService(call)
    jest.spyOn(service, 'queryGroupList').mockResolvedValue(emptyResult)

    await expect(service.queryGroupDetail('group-1', 'vm-1')).rejects.toBeInstanceOf(
      NotFoundException
    )
  })

  it('preserves errors from the VM tree request', async () => {
    const accessError = new Error('Operation denied')
    const service = createService(jest.fn().mockRejectedValue(accessError))
    jest.spyOn(service, 'queryGroupList').mockResolvedValue(emptyResult)

    await expect(service.queryGroupDetail('group-1', 'vm-1')).rejects.toBe(accessError)
  })
})
