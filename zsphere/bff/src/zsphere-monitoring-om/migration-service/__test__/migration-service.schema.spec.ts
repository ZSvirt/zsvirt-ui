jest.mock('@/api/zstack/base/query-base', () => ({
  Op: { eq: 'eq' }
}))

jest.mock('../migration-service.service', () => ({
  MigrationServiceService: class MigrationServiceService {}
}))

jest.mock('../query/vddk-upload-status-query.service', () => ({
  VddkUploadStatusQueryService: class VddkUploadStatusQueryService {}
}))

import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql'
import { Test } from '@nestjs/testing'
import { isEnumType, isObjectType } from 'graphql'

import {
  GatewayVmInstanceResolver,
  MigrationServiceInfoResolver
} from '../migration-service.resolver'

describe('migration service GraphQL schema contract', () => {
  it('exposes the existing VDDK query and the combined access status contract', async () => {
    const testingModule = await Test.createTestingModule({
      imports: [GraphQLSchemaBuilderModule]
    }).compile()
    const schemaFactory = testingModule.get(GraphQLSchemaFactory)
    const schema = await schemaFactory.create([
      MigrationServiceInfoResolver,
      GatewayVmInstanceResolver
    ])
    const migrationServiceInfo = schema.getType('MigrationServiceInfo')
    const gatewayVmInstance = schema.getType('GatewayVmInstance')
    const accessStatus = schema.getType('ZMigrateAccessStatus')
    const query = schema.getQueryType()

    expect(isObjectType(migrationServiceInfo)).toBe(true)
    expect(schema.getType('VddkPackageInfo')).toBeUndefined()
    expect(query?.getFields().getZMigrateInfos.type.toString()).toBe('MigrationServiceInfo')
    expect(query?.getFields().getZMigrateVddkUploaded.type.toString()).toBe('Boolean!')
    expect(query?.getFields().getZMigrateAccessStatus.type.toString()).toBe('ZMigrateAccessStatus!')
    if (!isObjectType(migrationServiceInfo)) {
      throw new Error('Migration service GraphQL type was not generated')
    }

    expect(migrationServiceInfo.getFields().vddkUploaded.type.toString()).toBe('Boolean')
    expect(migrationServiceInfo.getFields().vddkUploadStatus.type.toString()).toBe(
      'VddkUploadStatus!'
    )
    const uploadStatus = schema.getType('VddkUploadStatus')
    expect(isEnumType(uploadStatus)).toBe(true)
    if (!isEnumType(uploadStatus)) {
      throw new Error('VDDK upload status enum was not generated')
    }
    expect(uploadStatus.getValues().map(value => value.name)).toEqual([
      'NOT_UPLOADED',
      'UPLOADING',
      'UPLOADED',
      'UNAVAILABLE'
    ])
    expect(migrationServiceInfo.getFields().vddkPackages).toBeUndefined()

    expect(isObjectType(gatewayVmInstance)).toBe(true)
    if (!isObjectType(gatewayVmInstance)) {
      throw new Error('Gateway VM GraphQL type was not generated')
    }

    expect(gatewayVmInstance.getFields().vddk.type.toString()).toBe('GatewayVmVddkInfo')
    expect(schema.getType('GatewayVmVddkInfo')).toBeDefined()

    expect(isObjectType(accessStatus)).toBe(true)
    if (!isObjectType(accessStatus)) {
      throw new Error('ZMigration access status GraphQL type was not generated')
    }
    expect(accessStatus.getFields().managementVmState.type.toString()).toBe('String')
    expect(accessStatus.getFields().vddkUploadStatus.type.toString()).toBe('VddkUploadStatus!')
    expect(accessStatus.getFields().vddkUploaded).toBeUndefined()

    await testingModule.close()
  })
})
