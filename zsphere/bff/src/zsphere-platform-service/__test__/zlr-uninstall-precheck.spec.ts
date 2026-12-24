jest.mock('@/api/zstack/GetPlatformServiceInstancesAction', () => ({
  GetPlatformServiceInstancesAction: class GetPlatformServiceInstancesAction {}
}))
jest.mock('@/api/zstack/base/query-base', () => ({ Op: { eq: '=' } }))
jest.mock('@/api/zstack/GetZlrUninstallPrecheckAction', () => ({
  GetZlrUninstallPrecheckAction: class GetZlrUninstallPrecheckAction {}
}))
jest.mock('@/api/zstack/QueryPlatformServicePackageAction', () => ({
  QueryPlatformServicePackageAction: class QueryPlatformServicePackageAction {}
}))

import { BadGatewayException } from '@nestjs/common'

import { PlatformServiceQueryService } from '../query/platform-service-query.service'

describe('ZLR uninstall precheck query', () => {
  it('returns the backend result for the requested instance', async () => {
    const service = new PlatformServiceQueryService()
    const call = jest.fn().mockResolvedValue({
      canShutdown: false,
      hasReplicationTasks: true,
      replicationTaskCount: 3
    })
    Object.assign(service, { getZlrUninstallPrecheckAction: { call } })

    await expect(service.getZlrUninstallPrecheck('instance-1')).resolves.toEqual({
      canShutdown: false,
      hasReplicationTasks: true,
      replicationTaskCount: 3
    })
    expect(call).toHaveBeenCalledWith({ uuid: 'instance-1' })
  })

  it.each([
    { canShutdown: undefined, hasReplicationTasks: false, replicationTaskCount: 0 },
    { canShutdown: true, hasReplicationTasks: undefined, replicationTaskCount: 0 },
    { canShutdown: true, hasReplicationTasks: false, replicationTaskCount: -1 },
    { canShutdown: true, hasReplicationTasks: false, replicationTaskCount: 1.5 }
  ])('rejects malformed backend results', async result => {
    const service = new PlatformServiceQueryService()
    Object.assign(service, {
      getZlrUninstallPrecheckAction: { call: jest.fn().mockResolvedValue(result) }
    })

    await expect(service.getZlrUninstallPrecheck('instance-1')).rejects.toBeInstanceOf(
      BadGatewayException
    )
  })
})
