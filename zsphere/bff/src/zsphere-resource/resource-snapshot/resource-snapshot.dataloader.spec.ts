import { InternalServerErrorException, Scope } from '@nestjs/common'
import { SCOPE_OPTIONS_METADATA } from '@nestjs/common/constants'

jest.mock('dataloader', () => ({
  __esModule: true,
  default: jest.requireActual('dataloader')
}))

jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/api/zstack/CheckVolumeSnapshotGroupAvailabilityAction', () => ({
  CheckVolumeSnapshotGroupAvailabilityAction: class CheckVolumeSnapshotGroupAvailabilityAction {}
}))

jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: { multStringify: jest.fn() }
}))

jest.mock('./resource-snapshot-query/zsv-snapshot-query.service', () => ({
  ZSVResourceSnapshotQueryService: class ZSVResourceSnapshotQueryService {}
}))

jest.mock('./resource-snapshot.model', () => ({
  RevertState: { Available: 'Available', Unable: 'Unable' }
}))

import type { ZSVResourceSnapshotQueryService } from './resource-snapshot-query/zsv-snapshot-query.service'
import { SnapshotGroupIncompleteDataloader } from './resource-snapshot.dataloader'

const createDataloader = (
  getVolumeSnapshotGroupTree: jest.Mock
): SnapshotGroupIncompleteDataloader =>
  new SnapshotGroupIncompleteDataloader({
    getVolumeSnapshotGroupTree
  } as unknown as ZSVResourceSnapshotQueryService)

describe('SnapshotGroupIncompleteDataloader', () => {
  it('uses one VM tree request for multiple snapshot groups from the same VM', async () => {
    const getVolumeSnapshotGroupTree = jest.fn().mockResolvedValue({
      rootUuids: ['group-complete'],
      nodes: [
        { uuid: 'group-complete', incomplete: false },
        { uuid: 'group-incomplete', incomplete: true }
      ]
    })
    const dataloader = createDataloader(getVolumeSnapshotGroupTree)

    await expect(
      Promise.all([
        dataloader.query(' vm-1 ', 'group-complete'),
        dataloader.query('vm-1', 'group-incomplete')
      ])
    ).resolves.toEqual([false, true])

    expect(getVolumeSnapshotGroupTree).toHaveBeenCalledTimes(1)
    expect(getVolumeSnapshotGroupTree).toHaveBeenCalledWith('vm-1')
  })

  it('fails closed when the snapshot group is absent from the VM tree', async () => {
    const getVolumeSnapshotGroupTree = jest.fn().mockResolvedValue({
      rootUuids: [],
      nodes: []
    })
    const dataloader = createDataloader(getVolumeSnapshotGroupTree)

    await expect(dataloader.query('vm-1', 'group-missing')).rejects.toBeInstanceOf(
      InternalServerErrorException
    )
  })

  it('rejects incomplete lookup context before calling the tree service', async () => {
    const getVolumeSnapshotGroupTree = jest.fn()
    const dataloader = createDataloader(getVolumeSnapshotGroupTree)

    await expect(dataloader.query(' ', 'group-1')).rejects.toBeInstanceOf(
      InternalServerErrorException
    )
    expect(getVolumeSnapshotGroupTree).not.toHaveBeenCalled()
  })

  it('is request scoped so cached tree data cannot leak across GraphQL requests', () => {
    expect(Reflect.getMetadata(SCOPE_OPTIONS_METADATA, SnapshotGroupIncompleteDataloader)).toEqual({
      scope: Scope.REQUEST
    })
  })
})
