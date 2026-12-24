// Keep real Nest/Sequelize decorators while isolating an unrelated ESM dependency.
jest.mock('uuid', () => ({ v4: jest.fn(() => 'test-uuid') }))
jest.doMock(require.resolve('uuid', { paths: [require.resolve('sequelize')] }), () => ({
  v1: jest.fn(() => 'test-uuid'),
  v4: jest.fn(() => 'test-uuid')
}))
import {
  Module,
  Scope,
  type FactoryProvider,
  type InjectionToken,
  type ValueProvider
} from '@nestjs/common'
import { MODULE_METADATA, PROPERTY_DEPS_METADATA } from '@nestjs/common/constants'
import { ContextIdFactory, ModuleRef } from '@nestjs/core'
import { CONTEXT } from '@nestjs/graphql'
import { getModelToken } from '@nestjs/sequelize'
import { Test } from '@nestjs/testing'

import { GetZMigrateGatewayVmInstancesAction } from '@/api/zstack/GetZMigrateGatewayVmInstancesAction'
import { QueryLongJobAction } from '@/api/zstack/QueryLongJobAction'
import { ZsLongJob } from '@/model/zs-long-job.model'

import { MigrationServiceActionModule } from '../action/_module'
import { VddkUploadStatus } from '../migration-service.model'
import { MigrationServiceModule } from '../migration-service.module'
import { MigrationServiceInfoResolver } from '../migration-service.resolver'
import { VddkUploadStatusQueryService } from '../query/vddk-upload-status-query.service'

describe('VDDK upload status Module ownership and request wiring', () => {
  it('registers the Query and Resolver once in the real Feature Module', async () => {
    const providers: unknown[] = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      MigrationServiceModule
    )
    const actionProviders: unknown[] = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      MigrationServiceActionModule
    )
    expect(providers.filter(provider => provider === VddkUploadStatusQueryService)).toHaveLength(1)
    expect(providers.filter(provider => provider === MigrationServiceInfoResolver)).toHaveLength(1)
    expect(actionProviders).not.toContain(VddkUploadStatusQueryService)
    expect(Reflect.getMetadata(MODULE_METADATA.EXPORTS, MigrationServiceModule)).not.toContain(
      VddkUploadStatusQueryService
    )

    // Compile the production Module graph while substituting only external I/O dependencies.
    const localQuery = jest.fn().mockResolvedValue([])
    const gatewayQuery = jest.fn().mockResolvedValue({ managementVmInstanceUuid: 'management-vm' })
    const remoteQuery = jest.fn()
    const controllers: unknown[] = Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      MigrationServiceModule
    )
    const featureProviders = new Set([...providers, ...actionProviders, ...controllers])
    const externalTokens = new Set<InjectionToken>()
    for (const provider of featureProviders) {
      if (typeof provider !== 'function') {
        throw new Error('Expected a class Provider')
      }
      const dependencies: Array<{ type: InjectionToken }> =
        Reflect.getMetadata(PROPERTY_DEPS_METADATA, provider) ?? []
      for (const { type } of dependencies) {
        if (!featureProviders.has(type) && type !== ModuleRef && type !== CONTEXT) {
          externalTokens.add(type)
        }
      }
    }
    const externalProviders = [...externalTokens].map(token => {
      if (token === GetZMigrateGatewayVmInstancesAction) {
        // The production SDK has a request dependency through ZsHttpService.
        const gatewayProvider: FactoryProvider = {
          provide: GetZMigrateGatewayVmInstancesAction,
          scope: Scope.REQUEST,
          inject: [CONTEXT],
          useFactory: (context: { req: { headers: Record<string, string> } }) => ({
            call: (...args: unknown[]) => gatewayQuery(context.req.headers['x-session-id'], ...args)
          })
        }
        return gatewayProvider
      }
      const valueProvider: ValueProvider = {
        provide: token,
        useValue:
          token === getModelToken(ZsLongJob)
            ? { findAll: localQuery }
            : token === QueryLongJobAction
              ? { call: remoteQuery }
              : {}
      }
      return valueProvider
    })
    @Module({})
    class ExternalDependenciesModule {}
    const testingModule = await Test.createTestingModule({
      imports: [
        {
          module: ExternalDependenciesModule,
          global: true,
          providers: externalProviders,
          exports: [...externalTokens]
        },
        MigrationServiceModule
      ]
    }).compile()

    try {
      const contextId = ContextIdFactory.create()
      testingModule.registerRequestByContextId(
        { req: { headers: { 'x-session-id': 'caller-session' } } },
        contextId
      )
      const resolver = await testingModule.resolve(MigrationServiceInfoResolver, contextId)
      expect(resolver.vddkUploadStatusQueryService).toBeInstanceOf(VddkUploadStatusQueryService)
      // Constructing the Resolver or reading its other fields performs no upload-status lookup.
      expect(localQuery).not.toHaveBeenCalled()
      await expect(resolver.vddkUploadStatus({ vddkUploaded: true })).resolves.toBe(
        VddkUploadStatus.UPLOADED
      )
      expect(localQuery).toHaveBeenCalledTimes(2)
      expect(gatewayQuery).toHaveBeenCalledWith('caller-session', {}, {}, false)
      expect(remoteQuery).not.toHaveBeenCalled()

      const otherContextId = ContextIdFactory.create()
      testingModule.registerRequestByContextId(
        { req: { headers: { 'x-session-id': 'other-session' } } },
        otherContextId
      )
      const otherResolver = await testingModule.resolve(
        MigrationServiceInfoResolver,
        otherContextId
      )
      expect(otherResolver.vddkUploadStatusQueryService).not.toBe(
        resolver.vddkUploadStatusQueryService
      )
      const statuses = await Promise.all([
        resolver.vddkUploadStatus({ vddkUploaded: true }),
        otherResolver.vddkUploadStatus({ vddkUploaded: false })
      ])
      expect(statuses).toEqual([VddkUploadStatus.UPLOADED, VddkUploadStatus.NOT_UPLOADED])
      expect(gatewayQuery).toHaveBeenCalledWith('other-session', {}, {}, false)

      // The entry query must consume the same server-side LongJob reader as the overview.
      resolver.migrationServiceService.zqlService.call = jest.fn().mockResolvedValue({
        results: [{ total: 1 }]
      })
      gatewayQuery.mockResolvedValue({
        managementVmInstanceUuid: 'management-vm',
        gatewayVmInstances: [{ uuid: 'management-vm', state: 'Running' }]
      })
      localQuery.mockResolvedValue([{
        id: 1,
        state: 'RUNNING',
        longJobUuid: 'upload-job',
        data: { type: 'ZMigrate', vmInstanceUuid: 'management-vm' }
      }])
      remoteQuery.mockResolvedValue({
        inventories: [{ uuid: 'upload-job', state: 'Running' }]
      })
      await expect(resolver.getZMigrateAccessStatus()).resolves.toEqual({
        managementVmState: 'Running',
        vddkUploadStatus: VddkUploadStatus.UPLOADING
      })
      remoteQuery.mockResolvedValue({
        inventories: [{ uuid: 'upload-job', state: 'Succeeded' }]
      })
      await expect(resolver.getZMigrateAccessStatus()).resolves.toEqual({
        managementVmState: 'Running',
        vddkUploadStatus: VddkUploadStatus.UPLOADED
      })
    } finally {
      await testingModule.close()
    }
  })
})
