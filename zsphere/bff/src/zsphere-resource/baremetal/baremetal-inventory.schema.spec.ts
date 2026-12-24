import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql'
import { Test } from '@nestjs/testing'
import type { TestingModule } from '@nestjs/testing'
import { addResolversToSchema } from '@graphql-tools/schema'
import { graphql } from 'graphql'
import type { GraphQLSchema } from 'graphql'

import type { IActionHelperCallback } from '@/base/action-service'
import type { QueryAction } from '@/common/model/action-query.model'
import type { AbstractActionInput } from '@/common/model/action.model'
import { ActionTaskState } from '@/common/model/action.model'

import { CreateClusterService } from './baremetal-cluster/action/create'
import type { CreateBaremetalClusterInput } from './baremetal-cluster/action/create'
import { BaremetalClusterResolver } from './baremetal-cluster/baremetal-cluster.resolver'
import type { BaremetalInstance } from './baremetal-instance/baremetal-instance.model'
import { BaremetalInstanceResolver } from './baremetal-instance/baremetal-instance.resolver'
import { BaremetalInstanceQueryService } from './baremetal-instance/query/baremetal-instance-query.service'

jest.mock('uuid', () => ({ v4: () => 'test-uuid' }))
jest.mock('node-cron', () => ({ schedule: jest.fn() }))
jest.mock('dataloader', () => ({ __esModule: true, default: jest.requireActual('dataloader') }))

class TrackedCreateClusterService extends CreateClusterService {
  completion?: Promise<void>

  protected actionHelper(
    input: AbstractActionInput,
    resourceType: string,
    callback: IActionHelperCallback
  ) {
    this.completion = super.actionHelper(input, resourceType, callback)
    return this.completion
  }
}

describe('bare metal inventory GraphQL operations', () => {
  let module: TestingModule
  let schema: GraphQLSchema

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [GraphQLSchemaBuilderModule] }).compile()
    schema = await module
      .get(GraphQLSchemaFactory)
      .create([BaremetalInstanceResolver, BaremetalClusterResolver])
  })

  afterAll(async () => {
    await module.close()
  })

  it('keeps detail, list and recycle bin memory in bytes, including zero and unavailable scans', async () => {
    const scanValues = ['1048576 kB', '65591264 kB', '4294967296 kB', '0 kB', undefined, '0 B']
    const hardwareInventories = scanValues.map((memory, index) => ({
      chassisUuid: `chassis-${index}`,
      content: JSON.stringify({ memory, cpu_core: 32, cpu_model: 'Example   CPU' })
    }))
    hardwareInventories.push({ chassisUuid: 'chassis-6', content: '{' })
    const instances = Array.from({ length: 8 }, (_, index) => ({
      uuid: `host-${index}`,
      chassisUuid: `chassis-${index}`,
      state: [1, 6].includes(index) ? 'Destroyed' : 'Enabled'
    }))
    const queryService = new BaremetalInstanceQueryService()
    Object.assign(queryService, {
      zqlService: {
        call: jest.fn().mockImplementation(async (zql: string) => {
          const inventories = zql.includes('baremetalhardwareInfo')
            ? hardwareInventories
            : instances.filter(
                instance =>
                  (!zql.includes('uuid=') || zql.includes(`'${instance.uuid}'`)) &&
                  (!zql.includes("state='Destroyed'") || instance.state === 'Destroyed')
              )
          return { results: [{ inventories, total: inventories.length }] }
        })
      }
    })
    const resolver = new BaremetalInstanceResolver()
    resolver.baremetalInstanceQueryService = queryService
    const executableSchema = addResolversToSchema({
      schema,
      resolvers: {
        Query: {
          baremetalInstanceList: (_, { conditions = [] }: QueryAction) =>
            resolver.baremetalInstanceList({ conditions }),
          baremetalInstance: (_, { uuid }: { uuid: string }) => resolver.baremetalInstance(uuid)
        },
        BaremetalInstance: {
          hardwareInfo: (parent: BaremetalInstance) => resolver.hardwareInfo(parent)
        }
      }
    })
    const { data, errors } = await graphql({
      schema: executableSchema,
      source: `{
        baremetalInstance(uuid: "host-1") { uuid hardwareInfo { memory } }
        baremetalInstanceList { list { uuid hardwareInfo { memory cpuNum cpuModel } } }
        recycleBin: baremetalInstanceList(conditions: [{key: "state", value: "Destroyed"}]) {
          list { uuid hardwareInfo { memory } }
        }
      }`
    })

    expect(errors).toBeUndefined()
    expect(data?.baremetalInstance).toEqual({ uuid: 'host-1', hardwareInfo: { memory: 67165454336 } })
    expect(data?.baremetalInstanceList).toEqual({
      list: [
        ...[1073741824, 67165454336, 4398046511104, 0, null, null].map((memory, index) => ({
          uuid: `host-${index}`,
          hardwareInfo: { memory, cpuNum: 32, cpuModel: 'Example CPU' }
        })),
        { uuid: 'host-6', hardwareInfo: null },
        { uuid: 'host-7', hardwareInfo: null }
      ]
    })
    expect(data?.recycleBin).toEqual({
      list: [
        { uuid: 'host-1', hardwareInfo: { memory: 67165454336 } },
        { uuid: 'host-6', hardwareInfo: null }
      ]
    })
  })

  it('returns the instance when the optional hardware inventory request fails', async () => {
    const queryService = new BaremetalInstanceQueryService()
    Object.assign(queryService, {
      zqlService: {
        call: jest.fn()
          .mockResolvedValueOnce({ results: [{ inventories: [{ uuid: 'host-1', chassisUuid: 'chassis-1' }] }] })
          .mockRejectedValueOnce(new Error('hardware inventory unavailable'))
      }
    })
    const resolver = new BaremetalInstanceResolver()
    resolver.baremetalInstanceQueryService = queryService
    const executableSchema = addResolversToSchema({
      schema,
      resolvers: {
        Query: {
          baremetalInstance: (_, { uuid }: { uuid: string }) => resolver.baremetalInstance(uuid)
        },
        BaremetalInstance: {
          hardwareInfo: (parent: BaremetalInstance) => resolver.hardwareInfo(parent)
        }
      }
    })
    const { data, errors } = await graphql({
      schema: executableSchema,
      source: '{ baremetalInstance(uuid: "host-1") { uuid hardwareInfo { memory } } }'
    })

    expect(errors).toBeUndefined()
    expect(data?.baremetalInstance).toEqual({ uuid: 'host-1', hardwareInfo: null })
  })

  it.each(['  裸金属集群简介\nDeployment notes  ', '', null, undefined])(
    'preserves the create payload description %p through the platform call',
    async description => {
      const call = jest.fn().mockImplementation(async params => ({
        inventory: { uuid: 'cluster-1', name: params.name, description: params.description }
      }))
      const response = jest.fn()
      const service = new TrackedCreateClusterService()
      Object.assign(service, {
        createClusterAction: { call },
        recordActionService: {
          recordActionStart: jest.fn().mockResolvedValue(undefined),
          recordTaskStart: jest.fn().mockResolvedValue(undefined),
          recordTaskSuccess: jest.fn().mockResolvedValue(undefined),
          recordActionSuccess: jest.fn().mockResolvedValue(undefined)
        },
        pubSubService: { response }
      })
      const resolver = new BaremetalClusterResolver(service)
      const executableSchema = addResolversToSchema({
        schema,
        resolvers: {
          Mutation: {
            createBaremetalCluster: (_, { input }: { input: CreateBaremetalClusterInput }) =>
              resolver.createBaremetalCluster(input)
          }
        }
      })
      const payload = { name: 'baremetal', zoneUuid: 'zone-1' }
      const { data, errors } = await graphql({
        schema: executableSchema,
        source: `mutation ($input: CreateBaremetalClusterInput!) {
          createBaremetalCluster(input: $input) { actionId }
        }`,
        variableValues: {
          input: {
            payload: description === undefined ? payload : { ...payload, description },
            action: { actionId: 'action-1' }
          }
        }
      })
      await service.completion

      expect(errors).toBeUndefined()
      expect(data?.createBaremetalCluster).toEqual({ actionId: 'action-1' })
      expect(call).toHaveBeenCalledWith(
        { ...payload, description, hypervisorType: 'baremetal', type: 'baremetal', systemTags: [] },
        { actionId: 'action-1', taskId: expect.any(String) }
      )
      expect(response).toHaveBeenCalledWith(
        expect.objectContaining({
          state: ActionTaskState.success,
          fields: 'name,description'
        })
      )
      expect(JSON.parse(response.mock.calls[0][0].inventory)).toEqual({
        uuid: 'cluster-1',
        name: payload.name,
        description: description ?? null
      })
    }
  )
})
