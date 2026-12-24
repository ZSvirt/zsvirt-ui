// Sequelize's nested uuid package resolves its browser ESM entry in this Jest setup.
jest.doMock(require.resolve('uuid', { paths: [require.resolve('sequelize')] }), () => ({
  v1: jest.fn(() => 'test-uuid'),
  v4: jest.fn(() => 'test-uuid')
}))
jest.mock('@/api/zstack/base/query-base', () => ({ Op: { in: 'in' } }))
jest.mock('@/api/zstack/GetZMigrateGatewayVmInstancesAction', () => ({
  GetZMigrateGatewayVmInstancesAction: class GetZMigrateGatewayVmInstancesAction {}
}))
jest.mock('@/api/zstack/QueryLongJobAction', () => ({
  QueryLongJobAction: class QueryLongJobAction {}
}))

import { Logger } from '@nestjs/common'
import { getModelToken } from '@nestjs/sequelize'
import { Test } from '@nestjs/testing'
import { Op } from 'sequelize'

import { GetZMigrateGatewayVmInstancesAction } from '@/api/zstack/GetZMigrateGatewayVmInstancesAction'
import { QueryLongJobAction } from '@/api/zstack/QueryLongJobAction'
import { ZsLongJob } from '@/model/zs-long-job.model'

import { VddkUploadStatus } from '../migration-service.model'
import { VddkUploadStatusQueryService } from '../query/vddk-upload-status-query.service'

const row = (id = 1, overrides: Record<string, unknown> = {}) => ({
  id,
  state: 'RUNNING',
  longJobUuid: `job-${id}`,
  data: JSON.stringify({ type: 'ZMigrate', vmInstanceUuid: 'management-vm' }),
  ...overrides
})

describe('VDDK upload status query', () => {
  let query: VddkUploadStatusQueryService
  let localQuery: jest.Mock
  let remoteQuery: jest.Mock
  let gatewayQuery: jest.Mock
  let closeModule: () => Promise<void>

  beforeEach(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
    localQuery = jest.fn().mockResolvedValue([])
    remoteQuery = jest.fn().mockResolvedValue({ inventories: [] })
    gatewayQuery = jest.fn().mockResolvedValue({ managementVmInstanceUuid: 'management-vm' })
    const module = await Test.createTestingModule({
      providers: [
        VddkUploadStatusQueryService,
        { provide: getModelToken(ZsLongJob), useValue: { findAll: localQuery } },
        { provide: QueryLongJobAction, useValue: { call: remoteQuery } },
        { provide: GetZMigrateGatewayVmInstancesAction, useValue: { call: gatewayQuery } }
      ]
    }).compile()
    query = module.get(VddkUploadStatusQueryService)
    closeModule = () => module.close()
  })

  afterEach(async () => {
    await closeModule()
    jest.restoreAllMocks()
  })

  it.each([
    [true, VddkUploadStatus.UPLOADED],
    [false, VddkUploadStatus.NOT_UPLOADED],
    [undefined, VddkUploadStatus.UNAVAILABLE]
  ])(
    'uses the existing uploaded result %s when no candidate exists',
    async (uploaded, expected) => {
      await expect(query.getUploadStatus(uploaded)).resolves.toBe(expected)
      expect(remoteQuery).not.toHaveBeenCalled()
      expect(localQuery).toHaveBeenCalledWith({
        attributes: ['id', 'longJobUuid', 'data'],
        where: {
          id: { [Op.gt]: 0 },
          jobName: 'APIUploadSoftwarePackageToVmMsg',
          resourceType: 'MigrationService',
          state: { [Op.in]: ['RUNNING', 'CANCELING', 'SUSPENDED'] }
        },
        order: [['id', 'ASC']],
        limit: 100
      })
      // No userId condition: different users must see the same service's pending upload.
      expect(localQuery.mock.calls[0][0].where).not.toHaveProperty('userId')
      expect(gatewayQuery).toHaveBeenCalledWith({}, {}, false)
    }
  )

  it.each([
    ['Waiting', VddkUploadStatus.UPLOADING],
    ['Running', VddkUploadStatus.UPLOADING],
    ['Suspended', VddkUploadStatus.NOT_UPLOADED],
    ['Canceling', VddkUploadStatus.NOT_UPLOADED],
    ['Succeeded', VddkUploadStatus.UPLOADED],
    ['Canceled', VddkUploadStatus.UPLOADED],
    ['Failed', VddkUploadStatus.UPLOADED],
    ['Unknown', VddkUploadStatus.UNAVAILABLE],
    ['Success', VddkUploadStatus.UNAVAILABLE]
  ])('maps backend state %s without trusting local RUNNING', async (state, expected) => {
    localQuery.mockResolvedValue([row()])
    remoteQuery.mockResolvedValue({ inventories: [{ uuid: 'job-1', state }] })
    await expect(query.getUploadStatus(true)).resolves.toBe(expected)
    expect(remoteQuery).toHaveBeenCalledWith(
      {
        conditions: [{ key: 'uuid', op: 'in', values: ['job-1'] }],
        fields: ['uuid', 'state'],
        start: 0,
        limit: 50,
        sortBy: 'uuid',
        sortDirection: 'asc'
      },
      {},
      false
    )
  })

  it.each(['Succeeded', 'Failed', 'Canceled'])(
    'returns not uploaded for %s when no previous usable package exists',
    async state => {
      localQuery.mockResolvedValue([row()])
      remoteQuery.mockResolvedValue({ inventories: [{ uuid: 'job-1', state }] })
      await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.NOT_UPLOADED)
    }
  )

  it('treats a successfully queried missing job as not uploaded, even with an old package', async () => {
    localQuery.mockResolvedValue([row()])
    await expect(query.getUploadStatus(true)).resolves.toBe(VddkUploadStatus.NOT_UPLOADED)
  })

  it.each(['Suspended', 'Canceling', 'Failed', undefined])(
    'checks both jobs and preserves uploading when the other job is %s',
    async state => {
      localQuery.mockResolvedValue([row(), row(2)])
      remoteQuery.mockResolvedValue({
        inventories: [
          { uuid: 'job-1', state: 'Running' },
          ...(state ? [{ uuid: 'job-2', state }] : [])
        ]
      })
      await expect(query.getUploadStatus(true)).resolves.toBe(VddkUploadStatus.UPLOADING)
      expect(remoteQuery.mock.calls[0][0].conditions[0].values).toEqual(['job-1', 'job-2'])
    }
  )

  it('logs multiple active job UUIDs without jobData', async () => {
    localQuery.mockResolvedValue([row(), row(2)])
    remoteQuery.mockResolvedValue({
      inventories: [
        { uuid: 'job-1', state: 'Running' },
        { uuid: 'job-2', state: 'Waiting' }
      ]
    })
    await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.UPLOADING)
    expect(Logger.prototype.warn).toHaveBeenCalledWith({
      event: 'multiple-vddk-uploads',
      managementVmUuid: 'management-vm',
      longJobUuids: ['job-1', 'job-2']
    })
  })

  it('keeps an unknown second job unavailable instead of ignoring it after an active job', async () => {
    localQuery.mockResolvedValue([row(), row(2)])
    remoteQuery.mockResolvedValue({
      inventories: [
        { uuid: 'job-1', state: 'Running' },
        { uuid: 'job-2', state: 'Unknown' }
      ]
    })
    await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.UNAVAILABLE)
  })

  it('filters unrelated package types and management VMs, and deduplicates UUIDs', async () => {
    const records = [
      row(1, { data: JSON.stringify({ type: 'Other', vmInstanceUuid: 'management-vm' }) }),
      row(2, { data: { type: 'ZMigrate', vmInstanceUuid: 'other-vm' } }),
      row(3),
      row(4, { longJobUuid: 'job-3' })
    ]
    localQuery.mockImplementation(async params =>
      params.order[0][1] === 'DESC' ? [...records].reverse() : records
    )
    remoteQuery.mockResolvedValue({ inventories: [{ uuid: 'job-3', state: 'Running' }] })
    await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.UPLOADING)
    expect(remoteQuery.mock.calls[0][0].conditions[0].values).toEqual(['job-3'])
  })

  it('pages local candidates and remote UUID batches without truncating at the first page', async () => {
    localQuery
      .mockResolvedValueOnce(Array.from({ length: 100 }, (_, index) => row(index + 1)))
      .mockResolvedValueOnce([row(101)])
    remoteQuery.mockImplementation(async params => ({
      inventories: params.conditions[0].values
        .slice(params.start, params.start + params.limit)
        .map((uuid: string) => ({ uuid, state: uuid === 'job-101' ? 'Running' : 'Failed' }))
    }))
    await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.UPLOADING)
    expect(localQuery).toHaveBeenCalledTimes(3)
    expect(localQuery.mock.calls[1][0].where.id).toEqual({ [Op.gt]: 100 })
    expect(localQuery.mock.calls[2][0].order).toEqual([['id', 'DESC']])
    expect(remoteQuery.mock.calls.map(([params]) => params.start)).toEqual([0, 50, 100, 0])
    expect(
      remoteQuery.mock.calls.every(([params]) => params.conditions[0].values.length <= 100)
    ).toBe(true)
  })

  it.each([
    ['local data', () => [row(1, { data: '{' })]],
    ['missing type', () => [row(1, { data: '{}' })]],
    ['missing VM', () => [row(1, { data: '{"type":"ZMigrate"}' })]],
    ['missing UUID', () => [row(1, { longJobUuid: '' })]],
    ['invalid cursor', () => [row(0)]]
  ])('does not turn malformed %s into not uploaded', async (_name, records) => {
    localQuery.mockResolvedValue(records())
    await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.UNAVAILABLE)
    expect(remoteQuery).not.toHaveBeenCalled()
  })

  it.each([
    {},
    { inventories: null },
    { inventories: [{}] },
    { inventories: [{ uuid: 'unrequested-job', state: 'Running' }] },
    {
      inventories: [
        { uuid: 'job-1', state: 'Running' },
        { uuid: 'job-1', state: 'Running' }
      ]
    }
  ])('does not mistake an invalid backend response for a missing job %#', async response => {
    localQuery.mockResolvedValue([row()])
    remoteQuery.mockResolvedValue(response)
    await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.UNAVAILABLE)
  })

  it.each(['gateway', 'local', 'backend'])(
    'returns unavailable for %s permission/network failure',
    async source => {
      localQuery.mockResolvedValue([row()])
      const error = new Error('permission denied: https://user:secret@example/upload')
      if (source === 'gateway') {
        gatewayQuery.mockRejectedValue(error)
      }
      if (source === 'local') {
        localQuery.mockRejectedValue(error)
      }
      if (source === 'backend') {
        remoteQuery.mockRejectedValue(error)
      }
      await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.UNAVAILABLE)
      expect(JSON.stringify((Logger.prototype.warn as jest.Mock).mock.calls)).not.toContain(
        'secret'
      )
    }
  )

  it('returns not uploaded when there is no current management VM', async () => {
    gatewayQuery.mockResolvedValue({})
    await expect(query.getUploadStatus(true)).resolves.toBe(VddkUploadStatus.NOT_UPLOADED)
    expect(localQuery).not.toHaveBeenCalled()
  })

  it.each([
    [[], VddkUploadStatus.NOT_UPLOADED],
    [[{ uuid: 'job-1', state: 'Running' }], VddkUploadStatus.UPLOADING],
    [[{ uuid: 'job-1', state: 'Succeeded' }], VddkUploadStatus.UPLOADED]
  ])(
    'rechecks the latest UNKNOWN association after Cron has removed it from pending %#',
    async (inventories, expected) => {
      localQuery.mockResolvedValueOnce([]).mockResolvedValueOnce([row(1, { state: 'UNKNOWN' })])
      remoteQuery.mockResolvedValue({ inventories })
      await expect(query.getUploadStatus(true)).resolves.toBe(expected)
      expect(remoteQuery.mock.calls[0][0].conditions[0].values).toEqual(['job-1'])
    }
  )

  it('does not let a historical UNKNOWN job hide a later successful upload', async () => {
    localQuery
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row(2, { state: 'SUCCESS' }), row(1, { state: 'UNKNOWN' })])
    await expect(query.getUploadStatus(true)).resolves.toBe(VddkUploadStatus.UPLOADED)
    expect(remoteQuery).not.toHaveBeenCalled()
  })

  it('pages latest associations only until finding the current management VM', async () => {
    localQuery
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(
        Array.from({ length: 100 }, (_, index) =>
          row(200 - index, {
            data: JSON.stringify({ type: 'ZMigrate', vmInstanceUuid: 'other-vm' })
          })
        )
      )
      .mockResolvedValueOnce([row(100, { state: 'UNKNOWN' })])
    await expect(query.getUploadStatus(true)).resolves.toBe(VddkUploadStatus.NOT_UPLOADED)
    expect(localQuery.mock.calls[2][0].where.id).toEqual({ [Op.lt]: 101 })
    expect(remoteQuery.mock.calls[0][0].conditions[0].values).toEqual(['job-100'])
  })

  it('keeps a latest UNKNOWN job query failure unavailable', async () => {
    localQuery.mockResolvedValueOnce([]).mockResolvedValueOnce([row(1, { state: 'UNKNOWN' })])
    remoteQuery.mockRejectedValue(new Error('permission denied'))
    await expect(query.getUploadStatus(true)).resolves.toBe(VddkUploadStatus.UNAVAILABLE)
  })

  it('recovers uploading from the latest UNKNOWN even when no package has been uploaded', async () => {
    localQuery.mockResolvedValueOnce([]).mockResolvedValueOnce([row(1, { state: 'UNKNOWN' })])
    remoteQuery.mockResolvedValue({ inventories: [{ uuid: 'job-1', state: 'Running' }] })
    await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.UPLOADING)
  })

  it('lets the latest UNKNOWN real upload win over another canceling task', async () => {
    localQuery
      .mockResolvedValueOnce([row(1, { state: 'CANCELING' })])
      .mockResolvedValueOnce([row(2, { state: 'UNKNOWN' })])
    remoteQuery
      .mockResolvedValueOnce({ inventories: [{ uuid: 'job-1', state: 'Canceling' }] })
      .mockResolvedValueOnce({ inventories: [{ uuid: 'job-2', state: 'Running' }] })
    await expect(query.getUploadStatus(false)).resolves.toBe(VddkUploadStatus.UPLOADING)
  })
})
