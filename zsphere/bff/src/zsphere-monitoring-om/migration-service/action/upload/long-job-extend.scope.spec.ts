jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/api/zstack/QueryLongJobAction', () => ({
  QueryLongJobAction: class QueryLongJobAction {}
}))

jest.mock('@/api/zstack/QueryGlobalConfigAction', () => ({
  QueryGlobalConfigAction: class QueryGlobalConfigAction {}
}))

jest.mock('@/common/long-job/long-job.service', () => ({
  LongJobService: class LongJobService {}
}))

jest.mock('@/common/pub-sub/pub-sub.service', () => ({
  PubSubService: class PubSubService {}
}))

jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: { stringify: jest.fn(() => 'query') },
  ZOp: { eq: 'eq', like: 'like' }
}))

import { ContextIdFactory } from '@nestjs/core'
import { Test } from '@nestjs/testing'

import { ZQLService } from '@/api/zstack/base/zql-query'
import { QueryGlobalConfigAction } from '@/api/zstack/QueryGlobalConfigAction'
import { QueryLongJobAction } from '@/api/zstack/QueryLongJobAction'
import { PubSubService } from '@/common/pub-sub/pub-sub.service'

import LongJobExtend from './long-job-extend'

describe('LongJobExtend request isolation', () => {
  it('creates a different context-bound provider for concurrent GraphQL sessions', async () => {
    const testingModule = await Test.createTestingModule({
      providers: [
        LongJobExtend,
        ZQLService,
        QueryGlobalConfigAction,
        QueryLongJobAction,
        PubSubService,
        {
          provide: 'LoggerServiceUploadPackageLongJobService',
          useValue: { debugJson: jest.fn(), warnJson: jest.fn() }
        }
      ]
    }).compile()
    const firstContextId = ContextIdFactory.create()
    const secondContextId = ContextIdFactory.create()
    testingModule.registerRequestByContextId(
      { req: { headers: { 'x-session-id': 'session-673' } } },
      firstContextId
    )
    testingModule.registerRequestByContextId(
      { req: { headers: { 'x-session-id': 'session-803' } } },
      secondContextId
    )

    const [first, second] = await Promise.all([
      testingModule.resolve<LongJobExtend>(LongJobExtend, firstContextId),
      testingModule.resolve<LongJobExtend>(LongJobExtend, secondContextId)
    ])
    const firstSessionLookup = jest.fn().mockResolvedValue({ userId: 'user-673' })
    const secondSessionLookup = jest.fn().mockResolvedValue({ userId: 'user-803' })
    const firstLongJobCreate = jest.fn().mockResolvedValue({})
    const secondLongJobCreate = jest.fn().mockResolvedValue({})
    Object.assign(first, {
      _zsSession: { findOne: firstSessionLookup },
      zsLongJob: { create: firstLongJobCreate }
    })
    Object.assign(second, {
      _zsSession: { findOne: secondSessionLookup },
      zsLongJob: { create: secondLongJobCreate }
    })

    await Promise.all([
      first.record('job-name', '{}', 'action-673', 'long-job-673', 'MigrationService'),
      second.record('job-name', '{}', 'action-803', 'long-job-803', 'MigrationService')
    ])

    expect(first).not.toBe(second)
    expect(Reflect.get(first, '_context').req.headers['x-session-id']).toBe('session-673')
    expect(Reflect.get(second, '_context').req.headers['x-session-id']).toBe('session-803')
    expect(firstSessionLookup).toHaveBeenCalledWith({ where: { sessionId: 'session-673' } })
    expect(secondSessionLookup).toHaveBeenCalledWith({ where: { sessionId: 'session-803' } })
    expect(firstLongJobCreate).toHaveBeenCalledWith(
      expect.objectContaining({ clientJobUuid: 'action-673', userId: 'user-673' })
    )
    expect(secondLongJobCreate).toHaveBeenCalledWith(
      expect.objectContaining({ clientJobUuid: 'action-803', userId: 'user-803' })
    )

    await testingModule.close()
  })

  it('keeps two jobs and normalized targets correlated within one request', async () => {
    const testingModule = await Test.createTestingModule({
      providers: [
        LongJobExtend,
        ZQLService,
        QueryGlobalConfigAction,
        QueryLongJobAction,
        PubSubService,
        {
          provide: 'LoggerServiceUploadPackageLongJobService',
          useValue: { debugJson: jest.fn(), warnJson: jest.fn() }
        }
      ]
    }).compile()
    const contextId = ContextIdFactory.create()
    testingModule.registerRequestByContextId(
      { req: { headers: { 'x-session-id': 'session-batch' } } },
      contextId
    )
    const service = await testingModule.resolve<LongJobExtend>(LongJobExtend, contextId)
    const createLongJob = jest.fn().mockResolvedValue({})
    const submitLongJob = jest.fn(async (_param: unknown, actionInfo: { actionId: string }) => ({
      inventory: {
        apiId: `api-${actionInfo.actionId}`,
        uuid: `long-${actionInfo.actionId}`
      }
    }))
    const queryLongJob = jest.fn(
      async (params: { conditions: Array<{ value: string }> }, info: { sessionId: string }) => {
        const apiId = params.conditions[0].value
        const actionId = apiId.replace(/^api-/, '')
        return {
          inventories: [
            {
              uuid: `real-${actionId}`,
              state: 'Running',
              jobResult: JSON.stringify({
                uploadTaskUuid: `upload-${actionId}`,
                uploadUrl: `http://example.com/${actionId}`,
                observedSessionId: info.sessionId
              })
            }
          ]
        }
      }
    )
    const queryGlobalConfig = jest.fn().mockResolvedValue({
      inventories: [{ value: '60' }]
    })
    Object.assign(service, {
      _zsSession: { findOne: jest.fn().mockResolvedValue({ userId: 'user-batch' }) },
      zsLongJob: { create: createLongJob, update: jest.fn().mockResolvedValue([1]) },
      recordActionService: {
        recordActionStart: jest.fn().mockResolvedValue(undefined),
        recordTaskStart: jest.fn().mockResolvedValue(undefined),
        recordActionFailed: jest.fn().mockResolvedValue(undefined),
        recordTaskFailed: jest.fn().mockResolvedValue(undefined)
      },
      submitLongJobAction: { call: submitLongJob },
      queryGlobalConfigAction: { call: queryGlobalConfig },
      queryLongJobAction: { call: queryLongJob },
      pubSubService: { response: jest.fn() }
    })
    const normalizeTarget = (jobResult: Record<string, unknown>) => ({
      artifactUuid: String(jobResult.uploadTaskUuid),
      realUuid: String(jobResult.realUuid),
      uploadUrl: String(jobResult.uploadUrl),
      observedSessionId: String(jobResult.observedSessionId)
    })

    const [vddk673, vddk803] = await Promise.all([
      service.customCall(
        '上传 VDDK 6.7.3',
        'APIUploadSoftwarePackageToVmMsg',
        JSON.stringify({ url: 'upload://vddk-6.7.3.tar.gz' }),
        'action-673',
        'upload://vddk-6.7.3.tar.gz',
        'MigrationService',
        { normalizeTarget }
      ),
      service.customCall(
        '上传 VDDK 8.0.3',
        'APIUploadSoftwarePackageToVmMsg',
        JSON.stringify({ url: 'upload://vddk-8.0.3.tar.gz' }),
        'action-803',
        'upload://vddk-8.0.3.tar.gz',
        'MigrationService',
        { normalizeTarget }
      )
    ])

    expect(submitLongJob).toHaveBeenCalledTimes(2)
    expect(queryGlobalConfig).toHaveBeenCalledTimes(2)
    expect(queryGlobalConfig.mock.calls.map(call => call[1])).toEqual(
      expect.arrayContaining([
        { sessionId: 'session-batch', actionId: 'action-673' },
        { sessionId: 'session-batch', actionId: 'action-803' }
      ])
    )
    expect(queryGlobalConfig.mock.calls.every(call => call[2] === false)).toBe(true)
    expect(queryLongJob).toHaveBeenCalledTimes(2)
    expect(createLongJob.mock.calls.map(call => call[0])).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          clientJobUuid: 'action-673',
          longJobUuid: 'long-action-673'
        }),
        expect.objectContaining({
          clientJobUuid: 'action-803',
          longJobUuid: 'long-action-803'
        })
      ])
    )
    expect(JSON.parse(vddk673.jobResult ?? '{}')).toEqual({
      artifactUuid: 'upload-action-673',
      realUuid: 'real-action-673',
      uploadUrl: 'http://example.com/action-673',
      observedSessionId: 'session-batch'
    })
    expect(JSON.parse(vddk803.jobResult ?? '{}')).toEqual({
      artifactUuid: 'upload-action-803',
      realUuid: 'real-action-803',
      uploadUrl: 'http://example.com/action-803',
      observedSessionId: 'session-batch'
    })

    await testingModule.close()
  })
})
