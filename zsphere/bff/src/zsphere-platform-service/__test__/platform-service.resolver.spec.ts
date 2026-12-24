jest.mock('../query/platform-service-query.service', () => ({
  PlatformServiceQueryService: class PlatformServiceQueryService {}
}))

jest.mock('../query/platform-service-vm-instance-query.service', () => ({
  PlatformServiceVmInstanceQueryService: class PlatformServiceVmInstanceQueryService {}
}))

import {
  PlatformServiceResolver,
  PlatformServiceVmInstanceResolver
} from '../platform-service.resolver'

interface PlatformServiceStub {
  getCard?: jest.Mock
  getVmInstances?: jest.Mock
  listCards?: jest.Mock
}

function attachPlatformService<T extends object>(resolver: T, service: PlatformServiceStub): T {
  Object.assign(resolver, {
    platformServiceService: service,
    platformServiceQueryService: service,
    platformServiceVmInstanceQueryService: service
  })
  return resolver
}

describe('PlatformServiceResolver', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('delegates platform service list queries without manually forwarding GraphQL context', async () => {
    const service = {
      listCards: jest.fn().mockResolvedValue([
        { serviceType: 'ZLR' }, { serviceType: 'ZNS' }, { serviceType: 'ZCenter' }
      ])
    }
    const resolver = attachPlatformService(new PlatformServiceResolver(), service)

    await expect(
      (resolver.platformServices as unknown as () => Promise<unknown>)()
    ).resolves.toEqual([{ serviceType: 'ZCenter' }])

    expect(service.listCards).toHaveBeenCalledWith()
  })

  it('delegates single platform service queries without manually forwarding GraphQL context', async () => {
    const service = {
      getCard: jest.fn().mockResolvedValue({ serviceType: 'ZCenter' })
    }
    const resolver = attachPlatformService(new PlatformServiceResolver(), service)

    await expect(
      (resolver.platformService as unknown as (serviceType: string) => Promise<unknown>)('ZCenter')
    ).resolves.toEqual({ serviceType: 'ZCenter' })

    expect(service.getCard).toHaveBeenCalledWith('ZCenter')
  })

  it.each(['ZLR', 'ZNS'])('hides the %s platform service', async serviceType => {
    const service = { getCard: jest.fn() }
    const resolver = attachPlatformService(new PlatformServiceResolver(), service)

    await expect(resolver.platformService(serviceType)).resolves.toBeNull()
    expect(service.getCard).not.toHaveBeenCalled()
  })

  it('delegates platform service VM queries without manually forwarding GraphQL context', async () => {
    const service = {
      getVmInstances: jest.fn().mockResolvedValue([{ uuid: 'vm-1' }])
    }
    const resolver = attachPlatformService(new PlatformServiceVmInstanceResolver(), service)

    await expect(
      (
        resolver.platformServiceVmInstances as unknown as (instanceUuid: string) => Promise<unknown>
      )('instance-1')
    ).resolves.toEqual([{ uuid: 'vm-1' }])

    expect(service.getVmInstances).toHaveBeenCalledWith('instance-1')
  })
})
