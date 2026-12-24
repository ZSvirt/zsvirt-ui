import { Logger } from '@nestjs/common'

import type { ZQLService } from '@/api/zstack/base/zql-query'

jest.mock('dataloader', () => ({ __esModule: true, default: jest.requireActual('dataloader') }))
jest.mock('@/base/action-service', () => ({ ActionService: class {} }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({ ZStackApiBase: class {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class {} }))
jest.mock('@/api/zstack/GetAuditDataAction', () => ({ GetAuditDataAction: class {} }))
jest.mock('@/api/zstack/GetCurrentTimeAction', () => ({ GetCurrentTimeAction: class {} }))
jest.mock('@/api/zstack/GetPlatformTimeZoneAction', () => ({ GetPlatformTimeZoneAction: class {} }))
jest.mock('@/api/zstack/GetResourceNamesAction', () => ({ GetResourceNamesAction: class {} }))
jest.mock('@/api/zstack/QueryAccountAction', () => ({ QueryAccountAction: class {} }))

import type { Audit } from './audit.model'
import { AuditService } from './audit.service'

describe('AuditService.queryAuditList', () => {
  const record = (id: number, responseDump: string | null) => ({
    id,
    apiName: 'org.zstack.header.vm.APIStartVmInstanceMsg',
    responseDump,
    resourceType: 'VmInstanceVO',
    createTime: 10000,
    duration: 100,
    error: ''
  })

  function setup(inventories: Partial<Audit>[]) {
    const service = new AuditService()
    const call = jest
      .fn()
      .mockResolvedValue({ results: [{ inventories, total: inventories.length }] })
    service.zqlService = { call } as unknown as ZQLService
    return { service, call }
  }

  afterEach(() => jest.restoreAllMocks())

  it('保留截断记录和后续正常记录，不让附加响应解析中断审计导出', async () => {
    const dump = JSON.stringify({ id: 'response-id', data: 'x'.repeat(65536) }).slice(0, 65535)
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {})
    const { service } = setup([
      { ...record(1, dump), error: 'operation failed' },
      record(2, '{"id":"valid-response"}')
    ])

    const result = await service.queryAuditList({})

    expect(result.total).toBe(2)
    expect(result.list[0]).toMatchObject({
      id: 1,
      responseDump: dump,
      isError: true,
      apiName: 'StartVmInstance',
      createTime: 9900,
      time: 10000
    })
    expect(result.list[0].responseUuid).toBeUndefined()
    expect(result.list[1].responseUuid).toBe('valid-response')
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({ auditId: 1, responseDumpLength: 65535 })
    )
    expect(JSON.stringify(warn.mock.calls)).not.toContain(dump)
  })

  it.each([null, '', 'null'])('允许缺失的可选响应数据 %p', async dump => {
    const { service } = setup([record(1, dump)])
    const { list } = await service.queryAuditList({})
    expect(list[0]).toMatchObject({ id: 1, responseDump: dump, createTime: 9900, time: 10000 })
    expect(list[0].responseUuid).toBeUndefined()
  })

  it('查询服务失败时仍传播原始错误', async () => {
    const { service, call } = setup([])
    const failure = new Error('audit query unavailable')
    call.mockRejectedValue(failure)
    await expect(service.queryAuditList({})).rejects.toBe(failure)
  })
})
