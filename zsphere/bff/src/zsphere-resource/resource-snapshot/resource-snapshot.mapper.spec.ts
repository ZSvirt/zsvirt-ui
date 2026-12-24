jest.mock('@/common/model/action-query.model', () => ({
  QueryAction: class QueryAction {},
  QueryCommonResponse: () => class QueryCommonResponse {}
}))

jest.mock('@/hardware-resource/primary-storage/primary-storage.model', () => ({
  PrimaryStorage: class PrimaryStorage {}
}))

jest.mock('../vm-instance/vm-instance.model', () => ({
  VmInstance: class VmInstance {}
}))

jest.mock('../volume/model/volume.model', () => ({
  Volume: class Volume {}
}))

import {
  mapVolumeSnapshotGroupTree,
  VolumeSnapshotGroupTreeResponseContractError
} from './resource-snapshot.mapper'

function createLiveRef(snapshotUuid = 'snapshot-1') {
  return {
    volumeUuid: 'volume-1',
    volumeName: 'data-1',
    volumeType: 'Data',
    volumeSnapshotUuid: snapshotUuid,
    snapshotDeleted: false,
    snapshot: {
      uuid: snapshotUuid,
      name: 'snapshot-name',
      type: 'Hypervisor',
      format: 'qcow2',
      size: 1024
    }
  }
}

function createNode(uuid: string, children: unknown[] = []) {
  return {
    uuid,
    name: `group-${uuid}`,
    description: `description-${uuid}`,
    vmInstanceUuid: 'vm-1',
    createDate: 'Aug 24, 2026 4:19:14 PM',
    lastOpDate: 'Aug 24, 2026 4:19:15 PM',
    parentGroupUuid: null,
    current: false,
    incomplete: false,
    refs: [createLiveRef(`${uuid}-snapshot`)],
    children
  }
}

describe('mapVolumeSnapshotGroupTree', () => {
  it('maps missing and empty inventories to an empty forest', () => {
    expect(mapVolumeSnapshotGroupTree(undefined)).toEqual({ rootUuids: [], nodes: [] })
    expect(mapVolumeSnapshotGroupTree([])).toEqual({ rootUuids: [], nodes: [] })
  })

  it('preserves root order, pre-order traversal, backend states, ref order, and input immutability', () => {
    const child = {
      ...createNode('child'),
      parentGroupUuid: 'root-a',
      current: true,
      incomplete: true,
      refs: [
        createLiveRef('child-data-snapshot'),
        {
          volumeUuid: 'volume-deleted',
          volumeName: 'deleted-data',
          volumeType: 'Data',
          volumeSnapshotUuid: 'deleted-snapshot',
          snapshotDeleted: true,
          snapshot: { uuid: 'must-not-leak' }
        }
      ]
    }
    const inventories = [createNode('root-a', [child]), createNode('root-b')]
    const before = JSON.stringify(inventories)

    const result = mapVolumeSnapshotGroupTree(inventories)

    expect(result.rootUuids).toEqual(['root-a', 'root-b'])
    expect(result.nodes.map(node => node.uuid)).toEqual(['root-a', 'child', 'root-b'])
    expect(result.nodes[1]).toMatchObject({
      parentGroupUuid: 'root-a',
      current: true,
      incomplete: true
    })
    expect(result.nodes[1].refs).toHaveLength(2)
    expect(result.nodes[1].refs[0].snapshot).toEqual({ uuid: 'child-data-snapshot' })
    expect(result.nodes[1].refs[1].snapshotDeleted).toBe(true)
    expect(result.nodes[1].refs[1].snapshot).toBeNull()
    expect(result.nodes[1]).not.toHaveProperty('createDate')
    expect(result.nodes[1]).not.toHaveProperty('lastOpDate')
    expect(JSON.stringify(inventories)).toBe(before)
  })

  it('rejects missing required node and ref status fields', () => {
    const missingCurrent = createNode('root')
    delete (missingCurrent as { current?: boolean }).current
    const missingIncomplete = createNode('root')
    delete (missingIncomplete as { incomplete?: boolean }).incomplete
    const missingDeleted = createNode('root')
    delete (missingDeleted.refs[0] as { snapshotDeleted?: boolean }).snapshotDeleted

    for (const invalidInventories of [[missingCurrent], [missingIncomplete], [missingDeleted]]) {
      expect(() => mapVolumeSnapshotGroupTree(invalidInventories)).toThrow(
        VolumeSnapshotGroupTreeResponseContractError
      )
    }
  })

  it('rejects a live ref without a snapshot UUID', () => {
    const node = createNode('root')
    Object.assign(node.refs[0], { snapshot: { name: 'missing-uuid' } })

    expect(() => mapVolumeSnapshotGroupTree([node])).toThrow(
      VolumeSnapshotGroupTreeResponseContractError
    )
  })

  it('rejects malformed refs, duplicate UUIDs, and recursive cycles', () => {
    const malformedRefs = createNode('root')
    Object.assign(malformedRefs, { refs: {} })

    const duplicateUuid = [createNode('root'), createNode('root')]

    const cycleA = createNode('a')
    const cycleB = createNode('b')
    cycleA.children = [cycleB]
    cycleB.children = [cycleA]

    for (const invalidInventories of [[malformedRefs], duplicateUuid, [cycleA]]) {
      expect(() => mapVolumeSnapshotGroupTree(invalidInventories)).toThrow(
        VolumeSnapshotGroupTreeResponseContractError
      )
    }
  })
})
