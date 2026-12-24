import { ModuleRef } from '@nestjs/core'

import { RecordActionServiceBase } from './record-action-base.service'
import { RecordActionService } from './record-action.service'

// These methods do not resolve dependencies through ModuleRef.
const moduleRef = { resolve: jest.fn() } as unknown as ModuleRef

describe.each([
  ['request recorder', () => new RecordActionService()],
  ['cron recorder', () => new RecordActionServiceBase(moduleRef)]
] as const)('%s progress lifecycle', (_name, createService) => {
  const setup = () => {
    const service = createService()
    const row = { status: 'Running', progress: 42 }
    const update = jest.fn(async (values: Partial<typeof row>) => {
      Object.assign(row, values)
      return [1]
    })
    Object.assign(service, {
      zsAction: { update },
      cacheService: { get: jest.fn().mockResolvedValue({}) },
      logger: { debugJson: jest.fn() }
    })
    return { service, row }
  }

  it('preserves measured progress through suspension and recovery', async () => {
    const { service, row } = setup()
    await service.recordActionSuspended('action-1')
    expect(row).toEqual(expect.objectContaining({ status: 'Suspended', progress: 42 }))
    await service.recordActionResume('action-1')
    expect(row).toEqual(expect.objectContaining({ status: 'Running', progress: 42 }))
  })

  it('commits completion only with the successful terminal status', async () => {
    const { service, row } = setup()
    await service.recordActionSuccess('action-1')
    expect(row).toEqual(expect.objectContaining({ status: 'Success', progress: 100 }))
  })

  it('settles failed work without reporting a successful result', async () => {
    const { service, row } = setup()
    await service.recordActionFailed('action-1')
    expect(row).toEqual(expect.objectContaining({ status: 'Failed', progress: 100 }))
  })
})
