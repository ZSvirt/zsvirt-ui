jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined
}))

jest.mock('@/base/action-service', () => ({
  ActionService: class ActionService {}
}))

jest.mock('@/upload-session/upload-session.service', () => ({
  UploadSessionService: class UploadSessionService {}
}))

jest.mock('@/api/zstack/CheckPlatformServiceHealthAction', () => ({
  CheckPlatformServiceHealthAction: class CheckPlatformServiceHealthAction {}
}))

jest.mock('@/api/zstack/DeletePlatformServicePackageAction', () => ({
  DeletePlatformServicePackageAction: class DeletePlatformServicePackageAction {}
}))

jest.mock('@/api/zstack/DeployPlatformServiceAction', () => ({
  DeployPlatformServiceAction: class DeployPlatformServiceAction {}
}))

jest.mock('@/api/zstack/UndeployPlatformServiceAction', () => ({
  UndeployPlatformServiceAction: class UndeployPlatformServiceAction {}
}))

jest.mock('@/common/upload-package/upload-package-long-job.service', () => ({
  UploadPackageLongJobService: class UploadPackageLongJobService {}
}))

jest.mock('@/common/upload-package/upload-package-target', () => ({
  resolveUploadPackageArtifactUuid: jest.fn(),
  resolveUploadPackageUploadUrl: jest.fn()
}))

jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: {
    stringify: jest.fn()
  },
  ZOp: {
    like: 'like'
  }
}))

jest.mock('../action/upload/upload-platform-service-package.mapper', () => ({
  getUploadString: jest.fn(),
  parseUploadJobResult: jest.fn(),
  resolvePlatformServiceUploadArtifactUuid: jest.fn(),
  resolveSubmittedLongJobInventory: jest.fn(),
  resolveSubmittedTargetLongJobUuid: jest.fn(),
  toPlatformServiceUploadError: jest.fn(),
  toPlatformServiceUploadNotificationError: jest.fn()
}))

jest.mock('../action/upload/upload-platform-service-package.executor', () => ({
  PLATFORM_SERVICE_UPLOAD_JOB_NAME: 'APIUploadPlatformServicePackageMsg',
  PLATFORM_SERVICE_UPLOAD_RESOURCE_TYPE: 'PlatformService',
  UploadPlatformServicePackageExecutor: class UploadPlatformServicePackageExecutor {}
}))

jest.mock('../query/platform-service-query.service', () => ({
  PlatformServiceQueryService: class PlatformServiceQueryService {}
}))

jest.mock('../query/platform-service-vm-instance-query.service', () => ({
  PlatformServiceVmInstanceQueryService: class PlatformServiceVmInstanceQueryService {}
}))

import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql'
import { Test } from '@nestjs/testing'
import { isObjectType, printSchema } from 'graphql'

import { CheckPlatformServiceHealthService } from '../action/check-health'
import { DeletePlatformServicePackageService } from '../action/delete-package'
import { DeployPlatformServiceService } from '../action/deploy'
import { UndeployPlatformServiceService } from '../action/undeploy'
import { UploadPlatformServicePackageService } from '../action/upload/upload-platform-service-package'
import {
  PlatformServiceResolver,
  PlatformServiceVmInstanceResolver
} from '../platform-service.resolver'

describe('platform service GraphQL schema contract', () => {
  it('exposes three queries, four actions, and upload', async () => {
    const testingModule = await Test.createTestingModule({
      imports: [GraphQLSchemaBuilderModule]
    }).compile()
    const schemaFactory = testingModule.get(GraphQLSchemaFactory)
    const schema = await schemaFactory.create([
      PlatformServiceResolver,
      PlatformServiceVmInstanceResolver,
      CheckPlatformServiceHealthService,
      DeployPlatformServiceService,
      UndeployPlatformServiceService,
      DeletePlatformServicePackageService,
      UploadPlatformServicePackageService
    ])
    const schemaDefinition = printSchema(schema)
    const platformServiceCard = schema.getType('PlatformServiceCard')

    expect(schemaDefinition).toContain('platformServices: [PlatformServiceCard!]!')
    expect(schemaDefinition).toContain('platformService(serviceType: String!): PlatformServiceCard')
    expect(schemaDefinition).not.toContain('zlrUninstallPrecheck')
    expect(schemaDefinition).toContain(
      'platformServiceVmInstances(instanceUuid: String!): [PlatformServiceVmInstance!]!'
    )
    expect(schemaDefinition).toContain(
      'deployPlatformService(input: DeployPlatformServiceInput!): ActionResult!'
    )
    expect(schemaDefinition).toContain(
      'checkPlatformServiceHealth(input: CheckPlatformServiceHealthInput!): ActionResult!'
    )
    expect(schemaDefinition).toContain(
      'undeployPlatformService(input: UndeployPlatformServiceInput!): ActionResult!'
    )
    expect(schemaDefinition).toContain(
      'deletePlatformServicePackage(input: DeletePlatformServicePackageInput!): ActionResult!'
    )
    expect(schemaDefinition).toContain(
      'uploadPlatformServicePackage(input: UploadPlatformServicePackageInput!): UploadPlatformServicePackageResult!'
    )
    expect(schemaDefinition).not.toContain('runPlatformServiceAction')
    expect(schemaDefinition).not.toContain('RunPlatformServiceActionInput')
    expect(schemaDefinition).toContain(
      'input CheckPlatformServiceHealthInput {\n  payload: CheckPlatformServiceHealthPayload!\n  action: ActionInput!\n}'
    )
    expect(schemaDefinition).toContain(
      'input CheckPlatformServiceHealthPayload {\n  serviceType: String!\n  instanceUuid: String!\n}'
    )
    expect(isObjectType(platformServiceCard)).toBe(true)
    if (!isObjectType(platformServiceCard)) {
      throw new Error('PlatformServiceCard GraphQL type was not generated')
    }
    expect(platformServiceCard.getFields().serviceType.type.toString()).toBe('String!')
    expect(platformServiceCard.getFields().status.type.toString()).toBe('String!')
    expect(platformServiceCard.getFields().healthStatus.type.toString()).toBe('String!')
    expect(platformServiceCard.getFields().backupStorageType).toBeUndefined()
    expect(platformServiceCard.getFields().backupStorageFsid).toBeUndefined()
    expect(schema.getType('PlatformServiceType')).toBeUndefined()
    expect(schema.getType('PlatformServiceCardStatus')).toBeUndefined()
    expect(schema.getType('PlatformServiceHealthStatus')).toBeUndefined()

    await testingModule.close()
  })
})
