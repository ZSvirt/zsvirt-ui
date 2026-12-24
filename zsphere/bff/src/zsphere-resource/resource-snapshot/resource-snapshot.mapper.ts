import type { GetVolumeSnapshotGroupTreeResult } from '@/api/zstack/GetVolumeSnapshotGroupTreeAction'

import {
  ZSVVolumeSnapshotGroupTree,
  ZSVVolumeSnapshotGroupTreeNode,
  ZSVVolumeSnapshotGroupTreeRef,
  ZSVVolumeSnapshotGroupTreeSnapshot
} from './resource-snapshot.model'

type TreeRecord = Record<string, unknown>

export class VolumeSnapshotGroupTreeResponseContractError extends Error {
  constructor(message: string) {
    super(message)
    this.name = VolumeSnapshotGroupTreeResponseContractError.name
  }
}

function fail(path: string, message: string): never {
  throw new VolumeSnapshotGroupTreeResponseContractError(`${path}: ${message}`)
}

function isRecord(value: unknown): value is TreeRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireRecord(value: unknown, path: string): TreeRecord {
  if (!isRecord(value)) {
    fail(path, 'must be an object')
  }

  return value
}

function requireString(record: TreeRecord, key: string, path: string): string {
  const value = record[key]
  if (typeof value !== 'string' || value.trim().length === 0) {
    fail(`${path}.${key}`, 'must be a non-empty string')
  }

  return value
}

function optionalString(record: TreeRecord, key: string, path: string): string | undefined {
  const value = record[key]
  if (value === undefined || value === null) {
    return undefined
  }
  if (typeof value !== 'string') {
    fail(`${path}.${key}`, 'must be a string when present')
  }

  return value
}

function requireBoolean(record: TreeRecord, key: string, path: string): boolean {
  const value = record[key]
  if (typeof value !== 'boolean') {
    fail(`${path}.${key}`, 'must be a boolean')
  }

  return value
}

function optionalArray(record: TreeRecord, key: string, path: string): readonly unknown[] {
  const value = record[key]
  if (value === undefined || value === null) {
    return []
  }
  if (!Array.isArray(value)) {
    fail(`${path}.${key}`, 'must be an array when present')
  }

  return value
}

function requireArray(record: TreeRecord, key: string, path: string): readonly unknown[] {
  const value = record[key]
  if (!Array.isArray(value)) {
    fail(`${path}.${key}`, 'must be an array')
  }

  return value
}

function mapSnapshot(value: unknown, path: string): ZSVVolumeSnapshotGroupTreeSnapshot {
  const snapshot = requireRecord(value, path)

  return {
    uuid: requireString(snapshot, 'uuid', path)
  }
}

function mapRef(value: unknown, path: string): ZSVVolumeSnapshotGroupTreeRef {
  const ref = requireRecord(value, path)
  const snapshotDeleted = requireBoolean(ref, 'snapshotDeleted', path)

  return {
    volumeUuid: optionalString(ref, 'volumeUuid', path),
    volumeName: optionalString(ref, 'volumeName', path),
    volumeType: optionalString(ref, 'volumeType', path),
    volumeSnapshotUuid: optionalString(ref, 'volumeSnapshotUuid', path),
    snapshotDeleted,
    snapshot: snapshotDeleted ? null : mapSnapshot(ref.snapshot, `${path}.snapshot`)
  }
}

/**
 * Converts the generated SDK's recursive tree into the non-recursive GraphQL contract.
 * The generated SDK represents Java lists as any[], so this function narrows the boundary
 * to unknown before validating every response value it exposes.
 */
export function mapVolumeSnapshotGroupTree(
  inventories: GetVolumeSnapshotGroupTreeResult['inventories']
): ZSVVolumeSnapshotGroupTree {
  const rawInventories: unknown = inventories
  if (rawInventories === undefined || rawInventories === null) {
    return { rootUuids: [], nodes: [] }
  }
  if (!Array.isArray(rawInventories)) {
    fail('inventories', 'must be an array')
  }

  const rootUuids: string[] = []
  const nodes: ZSVVolumeSnapshotGroupTreeNode[] = []
  const seenUuids = new Set<string>()
  const visitingUuids = new Set<string>()

  const visitNode = (value: unknown, path: string): string => {
    const node = requireRecord(value, path)
    const uuid = requireString(node, 'uuid', path)

    if (visitingUuids.has(uuid)) {
      fail(path, `contains a cycle at uuid ${uuid}`)
    }
    if (seenUuids.has(uuid)) {
      fail(path, `contains a duplicate uuid ${uuid}`)
    }

    seenUuids.add(uuid)
    visitingUuids.add(uuid)

    try {
      const refs = requireArray(node, 'refs', path).map((ref, index) =>
        mapRef(ref, `${path}.refs[${index}]`)
      )
      const graphNode: ZSVVolumeSnapshotGroupTreeNode = {
        uuid,
        name: optionalString(node, 'name', path),
        description: optionalString(node, 'description', path),
        vmInstanceUuid: optionalString(node, 'vmInstanceUuid', path),
        parentGroupUuid: optionalString(node, 'parentGroupUuid', path),
        current: requireBoolean(node, 'current', path),
        incomplete: requireBoolean(node, 'incomplete', path),
        refs
      }

      nodes.push(graphNode)

      optionalArray(node, 'children', path).forEach((child, index) => {
        visitNode(child, `${path}.children[${index}]`)
      })

      return uuid
    } finally {
      visitingUuids.delete(uuid)
    }
  }

  rawInventories.forEach((inventory, index) => {
    rootUuids.push(visitNode(inventory, `inventories[${index}]`))
  })

  return { rootUuids, nodes }
}
