import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql'
import { Test } from '@nestjs/testing'
import { isObjectType, printSchema } from 'graphql'

jest.mock('@/api/zstack/CheckMemorySnapshotGroupConflictAction', () => ({
  CheckMemorySnapshotGroupConflictAction: class CheckMemorySnapshotGroupConflictAction {}
}))

jest.mock('@/api/zstack/QueryVolumeSnapshotTreeAction', () => ({
  QueryVolumeSnapshotTreeAction: class QueryVolumeSnapshotTreeAction {}
}))

jest.mock('@/common/model/action-query.model', () => {
  const { ArgsType, Field, Float, ObjectType } = jest.requireActual('@nestjs/graphql')

  class QueryAction {}
  ArgsType()(QueryAction)

  function QueryCommonResponse(classRef: abstract new (...args: never[]) => unknown) {
    class QueryCommonResponseModel {
      list?: unknown[]
      total?: number
    }

    ObjectType({ isAbstract: true })(QueryCommonResponseModel)
    Field(() => [classRef], { nullable: true })(QueryCommonResponseModel.prototype, 'list')
    Field(() => Float, { nullable: true })(QueryCommonResponseModel.prototype, 'total')
    return QueryCommonResponseModel
  }

  return { QueryAction, QueryCommonResponse }
})

jest.mock('@/hardware-resource/primary-storage/primary-storage.dataloader', () => ({
  PrimaryStorageDataloader: class PrimaryStorageDataloader {}
}))

jest.mock('@/hardware-resource/primary-storage/primary-storage.model', () => ({
  PrimaryStorage: (() => {
    const { Field, ObjectType } = require('@nestjs/graphql')
    class PrimaryStorage {
      uuid!: string
    }
    ObjectType()(PrimaryStorage)
    Field(() => String)(PrimaryStorage.prototype, 'uuid')
    return PrimaryStorage
  })()
}))

jest.mock('../vm-instance/vm-instance.model', () => ({
  VmInstance: (() => {
    const { Field, ObjectType } = require('@nestjs/graphql')
    class VmInstance {
      uuid!: string
    }
    ObjectType()(VmInstance)
    Field(() => String)(VmInstance.prototype, 'uuid')
    return VmInstance
  })()
}))

jest.mock('../volume/model/volume.model', () => ({
  Volume: (() => {
    const { Field, ObjectType } = require('@nestjs/graphql')
    class Volume {
      uuid!: string
    }
    ObjectType()(Volume)
    Field(() => String)(Volume.prototype, 'uuid')
    return Volume
  })()
}))

jest.mock('../vm-instance/vm-instance.dataloader', () => ({
  VmInstanceByVolumeDataloader: class VmInstanceByVolumeDataloader {},
  VmInstanceDataloader: class VmInstanceDataloader {}
}))

jest.mock('../volume/volume.dataloader', () => ({
  VolumeDataloader: class VolumeDataloader {}
}))

jest.mock('./resource-snapshot-query/zsv-snapshot-query.service', () => ({
  ZSVResourceSnapshotQueryService: class ZSVResourceSnapshotQueryService {}
}))

jest.mock('./resource-snapshot.dataloader', () => ({
  SnapshotGroupDataloader: class SnapshotGroupDataloader {},
  SnapshotGroupIncompleteDataloader: class SnapshotGroupIncompleteDataloader {},
  SnapshotGroupSizeDataloader: class SnapshotGroupSizeDataloader {}
}))

jest.mock('./resource-snapshot.service', () => ({
  ResourcesnapshotService: class ResourcesnapshotService {}
}))

import type { VolumeSnapshotGroup } from './resource-snapshot.model'
import {
  VolumeSnapshotGroupResolver,
  ZSVSnapshotGroupByVolumeResolver
} from './resource-snapshot.resolver'

describe('volume snapshot group tree GraphQL schema contract', () => {
  it('exposes the flattened non-recursive group tree query', async () => {
    const module = await Test.createTestingModule({
      imports: [GraphQLSchemaBuilderModule]
    }).compile()
    const schemaFactory = module.get(GraphQLSchemaFactory)
    const schema = await schemaFactory.create([VolumeSnapshotGroupResolver], { skipCheck: true })
    const definition = printSchema(schema)
    const tree = schema.getType('ZSVVolumeSnapshotGroupTree')
    const node = schema.getType('ZSVVolumeSnapshotGroupTreeNode')
    const ref = schema.getType('ZSVVolumeSnapshotGroupTreeRef')
    const snapshot = schema.getType('ZSVVolumeSnapshotGroupTreeSnapshot')
    const snapshotGroup = schema.getType('VolumeSnapshotGroup')

    expect(definition).toContain(
      'zsvVolumeSnapshotGroupTree(vmInstanceUuid: String!): ZSVVolumeSnapshotGroupTree!'
    )
    expect(definition).toContain(
      'volumeSnapshotGroup(uuid: String!, vmInstanceUuid: String): VolumeSnapshotGroup!'
    )
    expect(isObjectType(tree)).toBe(true)
    expect(isObjectType(node)).toBe(true)
    expect(isObjectType(ref)).toBe(true)
    expect(isObjectType(snapshot)).toBe(true)
    expect(isObjectType(snapshotGroup)).toBe(true)

    if (
      !isObjectType(tree) ||
      !isObjectType(node) ||
      !isObjectType(ref) ||
      !isObjectType(snapshot) ||
      !isObjectType(snapshotGroup)
    ) {
      throw new Error('The volume snapshot group tree schema types were not generated')
    }

    expect(tree.getFields().rootUuids.type.toString()).toBe('[String!]!')
    expect(tree.getFields().nodes.type.toString()).toBe('[ZSVVolumeSnapshotGroupTreeNode!]!')
    expect(node.getFields().current.type.toString()).toBe('Boolean!')
    expect(node.getFields().incomplete.type.toString()).toBe('Boolean!')
    expect(node.getFields().refs.type.toString()).toBe('[ZSVVolumeSnapshotGroupTreeRef!]!')
    expect(ref.getFields().snapshotDeleted.type.toString()).toBe('Boolean!')
    expect(ref.getFields().snapshot.type.toString()).toBe('ZSVVolumeSnapshotGroupTreeSnapshot')
    expect(Object.keys(snapshot.getFields())).toEqual(['uuid'])
    expect(snapshotGroup.getFields().incomplete.type.toString()).toBe('Boolean!')
    expect(node.getFields().children).toBeUndefined()
    expect(node.getFields().actualSize).toBeUndefined()
    expect(node.getFields().parentGroupUuids).toBeUndefined()
    expect(node.getFields().createDate).toBeUndefined()
    expect(node.getFields().lastOpDate).toBeUndefined()

    await module.close()
  })

  it('resolves snapshot group integrity with the VM and group UUIDs', async () => {
    const query = jest.fn().mockResolvedValue(true)
    const resolver = new VolumeSnapshotGroupResolver()
    Object.assign(resolver, {
      snapshotGroupIncompleteDataloader: { query }
    })

    await expect(
      resolver.incomplete({
        uuid: 'group-1',
        vmInstanceUuid: 'vm-1'
      } as VolumeSnapshotGroup)
    ).resolves.toBe(true)
    expect(query).toHaveBeenCalledWith('vm-1', 'group-1')
  })

  it('uses integrity and size already returned by the VM tree', async () => {
    const query = jest.fn()
    const resolver = new VolumeSnapshotGroupResolver()
    Object.assign(resolver, {
      snapshotGroupIncompleteDataloader: { query },
      snapshotGroupSizeDataloader: { query }
    })
    const group = { incomplete: false, totalSize: 0 } as VolumeSnapshotGroup

    expect(resolver.incomplete(group)).toBe(false)
    await expect(resolver.totalSize(group)).resolves.toBe(0)
    expect(query).not.toHaveBeenCalled()
  })

  it('returns the VM batched by the query service without using the legacy volume loader', () => {
    const query = jest.fn()
    const resolver = new ZSVSnapshotGroupByVolumeResolver()
    Object.assign(resolver, { vmInstanceByVolumeDataloader: { query } })
    const vm = { uuid: 'vm-1' }

    expect(resolver.vm({ volumeUuid: 'root-1', vm } as never)).toBe(vm)
    expect(query).not.toHaveBeenCalled()
  })
})
