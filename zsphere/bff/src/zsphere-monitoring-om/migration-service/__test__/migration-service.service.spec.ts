jest.mock('@/api/zstack/base/query-base', () => ({
  extractAndRemoveExtraCondition: jest.fn(() => [[], {}]),
  Op: {
    eq: 'eq',
    ne: 'ne',
    gte: 'gte',
    gt: 'gt',
    lte: 'lte',
    lt: 'lt',
    like: 'like',
    notLike: 'notLike',
    exactLike: 'exactLike',
    exactNotLike: 'notExactLike',
    is: 'is',
    not: 'not',
    in: 'in',
    notIn: 'notIn',
    has: 'has',
    notHas: 'notHas',
    query: 'query',
    getapi: 'getapi',
    and: 'and',
    or: 'or'
  }
}))

jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/api/zstack/GetZMigrateGatewayVmInstancesAction', () => ({
  GetZMigrateGatewayVmInstancesAction: class GetZMigrateGatewayVmInstancesAction {}
}))

jest.mock('@/api/zstack/GetZMigrateInfosAction', () => ({
  GetZMigrateInfosAction: class GetZMigrateInfosAction {}
}))

jest.mock('@/api/zstack/QueryLongJobAction', () => ({
  QueryLongJobAction: class QueryLongJobAction {}
}))

jest.mock('@/api/zstack/QuerySystemTagAction', () => ({
  QuerySystemTagAction: class QuerySystemTagAction {}
}))


jest.mock('../query/vddk-upload-status-query.service', () => ({
  VddkUploadStatusQueryService: class VddkUploadStatusQueryService {}
}))
jest.mock('@/common/zql/index', () => ({
  ...jest.requireActual('@/common/zql/index')
}))

import { GatewayVmQueryType, MigrationServiceService } from '../migration-service.service'
import { VddkUploadStatus } from '../migration-service.model'

const gatewayVmInstances = [
  {
    uuid: 'first-gateway-vm',
    name: 'zm-mn',
    state: 'Running',
    createDate: '2024-01-01T00:00:00Z',
    allVolumes: [{ size: 1024 }],
    vmNics: [{ ip: '192.0.2.10' }]
  },
  {
    uuid: 'service-gateway-vm',
    name: 'gateway-vm',
    state: 'Running',
    createDate: '2024-01-02T00:00:00Z',
    allVolumes: [{ size: 2048 }],
    vmNics: [{ ip: '192.0.2.11' }]
  },
  {
    uuid: 'destroyed-gateway-vm',
    name: 'destroyed-gateway-vm',
    state: 'Destroyed',
    createDate: '2024-01-03T00:00:00Z',
    allVolumes: [{ size: 4096 }],
    vmNics: [{ ip: '192.0.2.12' }]
  }
]

const createService = () => {
  const service = new MigrationServiceService()
  service.zqlService = {
    call: jest.fn()
  } as unknown as MigrationServiceService['zqlService']
  service.getZMigrateGatewayVmInstancesAction = {
    call: jest.fn().mockResolvedValue({ gatewayVmInstances })
  } as any
  service.vddkUploadStatusQueryService = {
    getUploadStatus: jest.fn().mockImplementation(async uploaded =>
      uploaded ? VddkUploadStatus.UPLOADED : VddkUploadStatus.NOT_UPLOADED
    )
  } as unknown as MigrationServiceService['vddkUploadStatusQueryService']
  return service
}

describe('MigrationServiceService VDDK status', () => {
  it.each([
    [1, true],
    [0, false]
  ])('maps ZQL total=%s for the focused core-shell guard', async (total, expected) => {
    const service = createService()
    const call = service.zqlService.call as jest.Mock
    call.mockResolvedValue({ results: [{ total }] })

    await expect(service.getZMigrateVddkUploaded()).resolves.toBe(expected)
    expect(call).toHaveBeenCalledWith(
      "count SystemTag where resourceType='VmInstanceVO' and tag like 'ZMigrateVddkUploaded::%' and resourceUuid in (query SystemTag.resourceUuid where resourceType='VmInstanceVO' and tag='ZMigrateManagementNodeVm')"
    )
  })

  it.each([
    undefined,
    {},
    { results: [] },
    { results: [{}] },
    { results: [{ total: '1' }] },
    { results: [{ total: -1 }] }
  ])('maps malformed ZQL result %# to not uploaded', async malformedResult => {
    const service = createService()
    const call = service.zqlService.call as jest.Mock
    call.mockResolvedValue(malformedResult)

    await expect(service.getZMigrateVddkUploaded()).resolves.toBe(false)
  })

  it.each(['SYS.1006', 'ZQL query failed'])(
    'maps query error %s to not uploaded',
    async message => {
      const service = createService()
      const queryError = new Error(message)
      const call = service.zqlService.call as jest.Mock
      call.mockRejectedValue(queryError)

      await expect(service.getZMigrateVddkUploaded()).resolves.toBe(false)
    }
  )

  it('combines VDDK readiness with the state of the authoritative management VM', async () => {
    const service = createService()
    const call = service.zqlService.call as jest.Mock
    call.mockResolvedValue({ results: [{ total: 1 }] })
    service.getZMigrateGatewayVmInstancesAction = {
      call: jest.fn().mockResolvedValue({
        managementVmInstanceUuid: 'management-vm',
        gatewayVmInstances: [
          { uuid: 'nbd-gateway-vm', name: 'nbd-gateway', state: 'Running' },
          { uuid: 'management-vm', name: 'ZMigrate-gateway', state: 'Stopped' }
        ]
      })
    } as unknown as MigrationServiceService['getZMigrateGatewayVmInstancesAction']

    await expect(service.getZMigrateAccessStatus()).resolves.toEqual({
      managementVmState: 'Stopped',
      vddkUploadStatus: VddkUploadStatus.UPLOADED
    })
    expect(service.getZMigrateGatewayVmInstancesAction.call).toHaveBeenCalledWith({})
    expect(call).toHaveBeenCalledWith(
      "count SystemTag where resourceType='VmInstanceVO' and tag like 'ZMigrateVddkUploaded::%' and resourceUuid='management-vm'"
    )
    expect(service.vddkUploadStatusQueryService.getUploadStatus).toHaveBeenCalledWith(true)
  })

  it.each([
    VddkUploadStatus.UPLOADING,
    VddkUploadStatus.UNAVAILABLE,
    VddkUploadStatus.NOT_UPLOADED,
    VddkUploadStatus.UPLOADED
  ])('uses authoritative upload status %s even when the old tag is true', async uploadStatus => {
    const service = createService()
    ;(service.zqlService.call as jest.Mock).mockResolvedValue({ results: [{ total: 1 }] })
    ;(service.getZMigrateGatewayVmInstancesAction.call as jest.Mock).mockResolvedValue({
      managementVmInstanceUuid: 'management-vm',
      gatewayVmInstances: [{ uuid: 'management-vm', state: 'Running' }]
    })
    ;(service.vddkUploadStatusQueryService.getUploadStatus as jest.Mock).mockResolvedValue(uploadStatus)

    await expect(service.getZMigrateAccessStatus()).resolves.toEqual({
      managementVmState: 'Running',
      vddkUploadStatus: uploadStatus
    })
    expect(service.vddkUploadStatusQueryService.getUploadStatus).toHaveBeenCalledWith(true)
  })

  it('preserves an unexpected upload-status query rejection', async () => {
    const service = createService()
    const queryError = new Error('upload status query failed')
    ;(service.zqlService.call as jest.Mock).mockResolvedValue({ results: [{ total: 1 }] })
    ;(service.getZMigrateGatewayVmInstancesAction.call as jest.Mock).mockResolvedValue({
      managementVmInstanceUuid: 'management-vm',
      gatewayVmInstances: [{ uuid: 'management-vm', state: 'Running' }]
    })
    ;(service.vddkUploadStatusQueryService.getUploadStatus as jest.Mock).mockRejectedValue(queryError)

    await expect(service.getZMigrateAccessStatus()).rejects.toBe(queryError)
  })

  it.each([
    [
      'management VM absent from the list',
      {
        managementVmInstanceUuid: 'missing-management-vm',
        gatewayVmInstances
      }
    ],
    [
      'management VM state absent',
      {
        managementVmInstanceUuid: 'first-gateway-vm',
        gatewayVmInstances: [{ uuid: 'first-gateway-vm' }]
      }
    ]
  ])('returns a nullable state when %s', async (_case, gatewayVmResult) => {
    const service = createService()
    const call = service.zqlService.call as jest.Mock
    call.mockResolvedValue({ results: [{ total: 0 }] })
    service.getZMigrateGatewayVmInstancesAction = {
      call: jest.fn().mockResolvedValue(gatewayVmResult)
    } as unknown as MigrationServiceService['getZMigrateGatewayVmInstancesAction']

    await expect(service.getZMigrateAccessStatus()).resolves.toEqual({
      managementVmState: null,
      vddkUploadStatus: VddkUploadStatus.NOT_UPLOADED
    })
  })

  it.each([
    ['missing management UUID', { gatewayVmInstances }],
    ['empty management UUID', { managementVmInstanceUuid: '', gatewayVmInstances }]
  ])('does not reuse another VM VDDK tag when %s', async (_case, gatewayVmResult) => {
    const service = createService()
    const call = service.zqlService.call as jest.Mock
    service.getZMigrateGatewayVmInstancesAction = {
      call: jest.fn().mockResolvedValue(gatewayVmResult)
    } as unknown as MigrationServiceService['getZMigrateGatewayVmInstancesAction']

    await expect(service.getZMigrateAccessStatus()).resolves.toEqual({
      managementVmState: null,
      vddkUploadStatus: VddkUploadStatus.NOT_UPLOADED
    })
    expect(call).not.toHaveBeenCalled()
  })

  it('keeps a VDDK query error visible in the combined access status', async () => {
    const service = createService()
    const queryError = new Error('ZQL query failed')
    const call = service.zqlService.call as jest.Mock
    call.mockRejectedValue(queryError)
    service.getZMigrateGatewayVmInstancesAction = {
      call: jest.fn().mockResolvedValue({
        managementVmInstanceUuid: 'management-vm',
        gatewayVmInstances: [{ uuid: 'management-vm', state: 'Running' }]
      })
    } as unknown as MigrationServiceService['getZMigrateGatewayVmInstancesAction']

    await expect(service.getZMigrateAccessStatus()).rejects.toBe(queryError)
  })

  it('keeps a management VM query error visible in the combined access status', async () => {
    const service = createService()
    const queryError = new Error('GetZMigrateGatewayVmInstances failed')
    const call = service.zqlService.call as jest.Mock
    call.mockResolvedValue({ results: [{ total: 1 }] })
    service.getZMigrateGatewayVmInstancesAction = {
      call: jest.fn().mockRejectedValue(queryError)
    } as unknown as MigrationServiceService['getZMigrateGatewayVmInstancesAction']

    await expect(service.getZMigrateAccessStatus()).rejects.toBe(queryError)
  })

  it('includes only the authoritative vddkUploaded state in the migration overview', async () => {
    const service = createService()
    service.getZMigrateInfosAction = {
      call: jest.fn().mockResolvedValue({
        zmigrateVmInstanceStatus: 'Running',
        version: '5.1.0',
        vddkUploaded: true
      })
    } as unknown as MigrationServiceService['getZMigrateInfosAction']
    service.getZMigrateGlobalConfigs = jest.fn().mockResolvedValue({})
    service.getZMigrateGatewayHostIp = jest.fn().mockResolvedValue('192.0.2.10')
    service.getFirstGatewayVmInfo = jest.fn().mockResolvedValue(null)
    service.getUpgradeTaskStatus = jest.fn().mockResolvedValue({
      upgradeTasks: [],
      hasRunningTask: false
    })

    const result = await service.getZMigrateInfos()

    expect(result?.vddkUploaded).toBe(true)
    expect(result).not.toHaveProperty('vddkPackages')
  })

  it('does not turn an absent overview decision into not uploaded', async () => {
    const service = createService()
    service.getZMigrateInfosAction = {
      call: jest.fn().mockResolvedValue({ zmigrateVmInstanceStatus: 'Running' })
    } as unknown as MigrationServiceService['getZMigrateInfosAction']
    service.getZMigrateGlobalConfigs = jest.fn().mockResolvedValue({})
    service.getZMigrateGatewayHostIp = jest.fn().mockResolvedValue('')
    service.getFirstGatewayVmInfo = jest.fn().mockResolvedValue(null)
    service.getUpgradeTaskStatus = jest.fn().mockResolvedValue({
      upgradeTasks: [],
      hasRunningTask: false
    })

    await expect(service.getZMigrateInfos()).resolves.toMatchObject({
      vddkUploaded: undefined
    })
  })
})

describe('MigrationServiceService.queryGatewayVmList', () => {
  it('filters the first gateway VM by default for the service management list', async () => {
    const service = createService()

    const result = await service.queryGatewayVmList({ replyWithCount: true })

    expect(result.list?.map(item => item.uuid)).toEqual(['service-gateway-vm'])
    expect(result.list?.[0]?.vddk).toBeUndefined()
  })

  it('keeps the first gateway VM when callers need the full gateway VM set', async () => {
    const service = createService()

    const result = await service.queryGatewayVmList({
      replyWithCount: false,
      type: GatewayVmQueryType.IncludeFirstGateway
    })

    expect(result.list?.map(item => item.uuid)).toEqual(['first-gateway-vm', 'service-gateway-vm'])
    expect(result.list?.[0]?.isFirstGateway).toBe(true)
  })

  it('passes through an explicit per-gateway VDDK state from the MN response', async () => {
    const service = createService()
    service.getZMigrateGatewayVmInstancesAction = {
      call: jest.fn().mockResolvedValue({
        gatewayVmInstances: [
          gatewayVmInstances[0],
          {
            ...gatewayVmInstances[1],
            vddk: {
              queryStatus: 'SUCCESS',
              readState: 'PARTIAL',
              ready: false,
              versions: [
                { version: '8.0.3', distributed: true },
                { version: '6.7.3', distributed: false }
              ],
              canonicalServUuid: 'serv-uuid'
            }
          }
        ]
      })
    } as unknown as MigrationServiceService['getZMigrateGatewayVmInstancesAction']

    const result = await service.queryGatewayVmList({ replyWithCount: true })

    expect(result.list?.[0]?.vddk).toEqual({
      queryStatus: 'SUCCESS',
      readState: 'PARTIAL',
      ready: false,
      versions: [
        { version: '8.0.3', distributed: true },
        { version: '6.7.3', distributed: false }
      ],
      canonicalServUuid: 'serv-uuid',
      queryError: undefined
    })
  })

  it('rejects malformed MN VDDK payloads instead of inventing a status', async () => {
    const service = createService()
    service.getZMigrateGatewayVmInstancesAction = {
      call: jest.fn().mockResolvedValue({
        gatewayVmInstances: [
          gatewayVmInstances[0],
          {
            ...gatewayVmInstances[1],
            vddk: { ready: true }
          }
        ]
      })
    } as unknown as MigrationServiceService['getZMigrateGatewayVmInstancesAction']

    const result = await service.queryGatewayVmList({ replyWithCount: true })

    expect(result.list?.[0]?.vddk).toBeUndefined()
  })
})
