import 'reflect-metadata'

function mockInjectableModule(exportName: string) {
  const { Injectable } = jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common')
  class MockProvider {
    call = jest.fn()
  }
  Object.defineProperty(MockProvider, 'name', { value: exportName })
  Injectable()(MockProvider)
  return { [exportName]: MockProvider }
}

jest.mock('@/api/zstack/CheckPlatformServiceHealthAction', () =>
  mockInjectableModule('CheckPlatformServiceHealthAction')
)
jest.mock('@/api/zstack/DeletePlatformServicePackageAction', () =>
  mockInjectableModule('DeletePlatformServicePackageAction')
)
jest.mock('@/api/zstack/DeployPlatformServiceAction', () =>
  mockInjectableModule('DeployPlatformServiceAction')
)
jest.mock('@/api/zstack/GetPlatformServiceInstancesAction', () =>
  mockInjectableModule('GetPlatformServiceInstancesAction')
)
jest.mock('@/api/zstack/GetPlatformServiceVmInstancesAction', () =>
  mockInjectableModule('GetPlatformServiceVmInstancesAction')
)
jest.mock('@/api/zstack/GetZlrUninstallPrecheckAction', () =>
  mockInjectableModule('GetZlrUninstallPrecheckAction')
)
jest.mock('@/api/zstack/GetUploadSoftwarePackageJobDetailsAction', () =>
  mockInjectableModule('GetUploadSoftwarePackageJobDetailsAction')
)
jest.mock('@/api/zstack/QueryLongJobAction', () => mockInjectableModule('QueryLongJobAction'))
jest.mock('@/api/zstack/QueryPlatformServicePackageAction', () =>
  mockInjectableModule('QueryPlatformServicePackageAction')
)
jest.mock('@/api/zstack/UndeployPlatformServiceAction', () =>
  mockInjectableModule('UndeployPlatformServiceAction')
)
jest.mock('@/api/zstack/UploadPlatformServicePackageAction', () =>
  mockInjectableModule('UploadPlatformServicePackageAction')
)
jest.mock('@/api/zstack/base/zql-query', () => mockInjectableModule('ZQLService'))
jest.mock('@/api/zstack/base/query-base', () => ({ Op: { eq: '=' } }))

jest.mock('@/base/action-service', () => ({
  ActionService: class ActionService {
    protected actionHelper = jest.fn()

    protected getSessionId(): string {
      return 'test-session'
    }
  }
}))

jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: {
    multStringify: jest.fn()
  },
  ZOp: {
    in: 'in'
  }
}))

jest.mock('@/common/logger/logger.decorator', () => ({
  Logger: () => () => undefined,
  loggerNames: []
}))

jest.mock('@/common/upload-package/upload-package-long-job.service', () => ({
  UploadPackageLongJobService: class UploadPackageLongJobService {
    customCall = jest.fn()
  }
}))

jest.mock('@/model/zs-long-job.model', () => ({
  ZsLongJob: class ZsLongJob {}
}))

jest.mock('@/model/zs-session.model', () => ({
  ZsSession: class ZsSession {}
}))

jest.mock('sequelize', () => ({
  Op: {
    in: 'in'
  }
}))

jest.mock('@nestjs/sequelize', () => {
  const { Inject, Module } = jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common')
  const getModelToken = (model: { name: string }) => `TestModel:${model.name}`

  class TestSequelizeFeatureModule {}
  Module({})(TestSequelizeFeatureModule)

  return {
    InjectModel: (model: { name: string }) => Inject(getModelToken(model)),
    SequelizeModule: {
      forFeature: (models: Array<{ name: string }>) => ({
        module: TestSequelizeFeatureModule,
        providers: models.map(model => ({
          provide: getModelToken(model),
          useValue: {}
        })),
        exports: models.map(getModelToken)
      })
    },
    getModelToken
  }
})

jest.mock('@/upload-session/upload-proxy.service', () => {
  const { Injectable } = jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common')

  class UploadProxyService {
    proxyUpload = jest.fn()
  }
  Injectable()(UploadProxyService)
  return { UploadProxyService }
})

jest.mock('@/upload-session/upload-session.service', () => {
  const { Injectable } = jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common')

  class UploadSessionService {
    acknowledgeChunk = jest.fn()
    cancelUploadSessionsByArtifact = jest.fn()
    register = jest.fn()
    update = jest.fn()
  }
  Injectable()(UploadSessionService)
  return { UploadSessionService }
})

jest.mock('@/upload-session/upload-session.module', () => {
  const { Global, Module } = jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common')
  const { UploadProxyService } =
    require('@/upload-session/upload-proxy.service') as typeof import('@/upload-session/upload-proxy.service')
  const { UploadSessionService } =
    require('@/upload-session/upload-session.service') as typeof import('@/upload-session/upload-session.service')
  const { UploadSessionPolicyRegistry } =
    require('@/upload-session/upload-session-policy.registry') as typeof import('@/upload-session/upload-session-policy.registry')

  class UploadSessionModule {}
  Global()(UploadSessionModule)
  Module({
    providers: [UploadSessionService, UploadProxyService, UploadSessionPolicyRegistry],
    exports: [UploadSessionService, UploadProxyService, UploadSessionPolicyRegistry]
  })(UploadSessionModule)
  return { UploadSessionModule }
})

jest.mock('@/api/zstack/zstack-api.module', () => {
  const { Global, Module } = jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common')
  const { GetUploadSoftwarePackageJobDetailsAction } =
    require('@/api/zstack/GetUploadSoftwarePackageJobDetailsAction') as typeof import('@/api/zstack/GetUploadSoftwarePackageJobDetailsAction')
  const { QueryLongJobAction } =
    require('@/api/zstack/QueryLongJobAction') as typeof import('@/api/zstack/QueryLongJobAction')
  const { ZQLService } =
    require('@/api/zstack/base/zql-query') as typeof import('@/api/zstack/base/zql-query')
  const providers = [GetUploadSoftwarePackageJobDetailsAction, QueryLongJobAction, ZQLService]

  class ZStackApiModule {}
  Global()(ZStackApiModule)
  Module({ providers, exports: providers })(ZStackApiModule)
  return { ZStackApiModule }
})

import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo'
import { RequestMethod } from '@nestjs/common'
import {
  HTTP_CODE_METADATA,
  METHOD_METADATA,
  MODULE_METADATA,
  PATH_METADATA
} from '@nestjs/common/constants'
import { GraphQLModule, GraphQLSchemaHost } from '@nestjs/graphql'
import { Test, TestingModule } from '@nestjs/testing'
import { printSchema } from 'graphql'

import { CheckPlatformServiceHealthAction } from '@/api/zstack/CheckPlatformServiceHealthAction'
import { DeletePlatformServicePackageAction } from '@/api/zstack/DeletePlatformServicePackageAction'
import { DeployPlatformServiceAction } from '@/api/zstack/DeployPlatformServiceAction'
import { GetPlatformServiceInstancesAction } from '@/api/zstack/GetPlatformServiceInstancesAction'
import { GetPlatformServiceVmInstancesAction } from '@/api/zstack/GetPlatformServiceVmInstancesAction'
import { GetZlrUninstallPrecheckAction } from '@/api/zstack/GetZlrUninstallPrecheckAction'
import { QueryPlatformServicePackageAction } from '@/api/zstack/QueryPlatformServicePackageAction'
import { UndeployPlatformServiceAction } from '@/api/zstack/UndeployPlatformServiceAction'
import { UploadPlatformServicePackageAction } from '@/api/zstack/UploadPlatformServicePackageAction'
import { UploadSessionPolicyRegistry } from '@/upload-session/upload-session-policy.registry'

import { PlatformServiceActionModule } from '../action/_module'
import { CheckPlatformServiceHealthService } from '../action/check-health'
import { DeletePlatformServicePackageService } from '../action/delete-package'
import { DeployPlatformServiceService } from '../action/deploy'
import { UndeployPlatformServiceService } from '../action/undeploy'
import { PlatformServiceUploadModule } from '../action/upload/_module'
import { PlatformServiceUploadLongJobService } from '../action/upload/platform-service-upload-long-job.service'
import { PlatformServiceUploadSessionPolicy } from '../action/upload/platform-service-upload-session.policy'
import { UploadPlatformServicePackageService } from '../action/upload/upload-platform-service-package'
import { UploadPlatformServicePackageController } from '../action/upload/upload-platform-service-package.controller'
import { UploadPlatformServicePackageExecutor } from '../action/upload/upload-platform-service-package.executor'
import { PlatformServiceModule } from '../platform-service.module'
import {
  PlatformServiceResolver,
  PlatformServiceVmInstanceResolver
} from '../platform-service.resolver'
import { PlatformServiceQueryModule } from '../query/_module'
import { PlatformServiceQueryService } from '../query/platform-service-query.service'
import { PlatformServiceVmInstanceQueryService } from '../query/platform-service-vm-instance-query.service'

type ProviderToken = abstract new (...args: never[]) => unknown

function getModuleProviders(moduleType: ProviderToken): ProviderToken[] {
  return Reflect.getMetadata(MODULE_METADATA.PROVIDERS, moduleType) ?? []
}

function getProviderOwners(modules: ProviderToken[], provider: ProviderToken): ProviderToken[] {
  return modules.filter(moduleType => getModuleProviders(moduleType).includes(provider))
}

describe('PlatformServiceModule assembly', () => {
  let testingModule: TestingModule

  beforeAll(async () => {
    testingModule = await Test.createTestingModule({
      imports: [PlatformServiceModule]
    }).compile()
    await testingModule.init()
  })

  afterAll(async () => {
    await testingModule?.close()
  })

  it('compiles the real feature module and resolves its GraphQL and REST entry points', () => {
    expect(testingModule.get(PlatformServiceResolver)).toBeInstanceOf(PlatformServiceResolver)
    expect(testingModule.get(PlatformServiceVmInstanceResolver)).toBeInstanceOf(
      PlatformServiceVmInstanceResolver
    )
    expect(testingModule.get(DeployPlatformServiceService)).toBeInstanceOf(
      DeployPlatformServiceService
    )
    expect(testingModule.get(CheckPlatformServiceHealthService)).toBeInstanceOf(
      CheckPlatformServiceHealthService
    )
    expect(testingModule.get(UndeployPlatformServiceService)).toBeInstanceOf(
      UndeployPlatformServiceService
    )
    expect(testingModule.get(DeletePlatformServicePackageService)).toBeInstanceOf(
      DeletePlatformServicePackageService
    )
    expect(testingModule.get(UploadPlatformServicePackageService)).toBeInstanceOf(
      UploadPlatformServicePackageService
    )
    expect(testingModule.get(UploadPlatformServicePackageExecutor)).toBeInstanceOf(
      UploadPlatformServicePackageExecutor
    )
    expect(testingModule.get(UploadPlatformServicePackageController)).toBeInstanceOf(
      UploadPlatformServicePackageController
    )
  })

  it('keeps every platform provider owned by exactly one feature module', () => {
    const featureModules = [
      PlatformServiceModule,
      PlatformServiceQueryModule,
      PlatformServiceActionModule,
      PlatformServiceUploadModule
    ]
    const ownership = new Map<ProviderToken, ProviderToken>([
      [PlatformServiceResolver, PlatformServiceModule],
      [PlatformServiceVmInstanceResolver, PlatformServiceModule],
      [QueryPlatformServicePackageAction, PlatformServiceQueryModule],
      [GetPlatformServiceInstancesAction, PlatformServiceQueryModule],
      [GetPlatformServiceVmInstancesAction, PlatformServiceQueryModule],
      [GetZlrUninstallPrecheckAction, PlatformServiceQueryModule],
      [PlatformServiceQueryService, PlatformServiceQueryModule],
      [PlatformServiceVmInstanceQueryService, PlatformServiceQueryModule],
      [DeployPlatformServiceAction, PlatformServiceActionModule],
      [CheckPlatformServiceHealthAction, PlatformServiceActionModule],
      [UndeployPlatformServiceAction, PlatformServiceActionModule],
      [DeletePlatformServicePackageAction, PlatformServiceActionModule],
      [DeployPlatformServiceService, PlatformServiceActionModule],
      [CheckPlatformServiceHealthService, PlatformServiceActionModule],
      [UndeployPlatformServiceService, PlatformServiceActionModule],
      [DeletePlatformServicePackageService, PlatformServiceActionModule],
      [UploadPlatformServicePackageAction, PlatformServiceUploadModule],
      [UploadPlatformServicePackageExecutor, PlatformServiceUploadModule],
      [PlatformServiceUploadLongJobService, PlatformServiceUploadModule],
      [PlatformServiceUploadSessionPolicy, PlatformServiceUploadModule],
      [UploadPlatformServicePackageService, PlatformServiceUploadModule]
    ])

    ownership.forEach((expectedModule, provider) => {
      expect(getProviderOwners(featureModules, provider)).toEqual([expectedModule])
      expect(testingModule.get(provider)).toBeInstanceOf(provider)
    })

    const allProviders = featureModules.flatMap(getModuleProviders)
    expect(new Set(allProviders).size).toBe(allProviders.length)
  })

  it('registers the platform upload behavior in the common policy registry', () => {
    expect(
      testingModule.get(UploadSessionPolicyRegistry).resolve('platformServicePackage')
    ).toEqual(
      expect.objectContaining({
        uploadType: 'platformServicePackage',
        recovery: 'disabled',
        failedLongJobHandling: 'terminal',
        recreateJobRejectedMessage:
          'Platform service package upload retry cannot reuse common software package retry'
      })
    )
  })

  it('registers the platform upload controller only in the upload module', () => {
    expect(Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, PlatformServiceUploadModule)).toEqual([
      UploadPlatformServicePackageController
    ])
    expect(Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, PlatformServiceActionModule)).toBe(
      undefined
    )
    expect(Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, PlatformServiceModule)).toBe(undefined)
  })

  it.each([
    ['transition', 'uploadPlatformServicePackage', RequestMethod.POST],
    [
      'platformServiceFileUploadCheck',
      'uploadPlatformServicePackagehashcheck/:hash',
      RequestMethod.GET
    ],
    ['complete', 'uploadPlatformServicePackage/complete/:longJobUuid', RequestMethod.POST]
  ] as const)(
    'registers %s on the expected REST path and method',
    (methodName, expectedPath, expectedMethod) => {
      const prototype = UploadPlatformServicePackageController.prototype
      const handler = prototype[methodName]

      expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(expectedPath)
      expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(expectedMethod)
      expect(Reflect.getMetadata(PATH_METADATA, UploadPlatformServicePackageController)).toBe('api')
    }
  )

  it('keeps complete as a void POST using Nest default 201 semantics', async () => {
    const prototype = UploadPlatformServicePackageController.prototype
    const handler = (prototype as unknown as Record<string, (...args: unknown[]) => unknown>)
      .complete
    const controller = testingModule.get(UploadPlatformServicePackageController)
    const executor = testingModule.get(UploadPlatformServicePackageExecutor)
    const completeSpy = jest.spyOn(executor, 'complete').mockResolvedValue(undefined)
    const request = {
      headers: {
        'x-session-id': 'session-1'
      }
    }

    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(RequestMethod.POST)
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, handler)).toBeUndefined()
    expect(Reflect.getMetadata('design:returntype', prototype, 'complete')).toBe(Promise)
    await expect(controller.complete('long-job-1', request as never)).resolves.toBeUndefined()
    expect(completeSpy).toHaveBeenCalledWith('session-1', 'long-job-1')
  })

  it('builds the GraphQL schema by discovering resolvers from the real feature module', async () => {
    const schemaTestingModule = await Test.createTestingModule({
      imports: [
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true
        }),
        PlatformServiceModule
      ]
    }).compile()

    try {
      await schemaTestingModule.init()
      const schemaDefinition = printSchema(schemaTestingModule.get(GraphQLSchemaHost).schema)

      expect(schemaDefinition).toContain('platformServices: [PlatformServiceCard!]!')
      expect(schemaDefinition).toContain(
        'platformService(serviceType: String!): PlatformServiceCard'
      )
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
    } finally {
      await schemaTestingModule.close()
    }
  })
})
