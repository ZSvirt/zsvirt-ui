import type { ZQLService } from '@/api/zstack/base/zql-query'

import { ZWatchAlarmQueryService } from './zwatch-alarm-query/zwatch-alarm-query.service'
import type { AlarmLabels } from './zwatch.alarm.model'
import { ZWatchAlarmResolver } from './zwatch.alarm.resolver'

jest.mock('dataloader', () => ({ __esModule: true, default: jest.requireActual('dataloader') }))

describe('ZWatchAlarmResolver.filteredAlarmResourceCount for bare metal', () => {
  const call = jest.fn()
  const resolver = new ZWatchAlarmResolver()
  const queryService = new ZWatchAlarmQueryService()
  queryService.zqlService = { call } as unknown as ZQLService
  resolver.zwatchAlarmQueryService = queryService

  function count(labels?: AlarmLabels[]) {
    return resolver.filteredAlarmResourceCount({
      uuid: 'alarm-uuid',
      namespace: 'ZStack/BaremetalVM',
      labels
    } as Parameters<ZWatchAlarmResolver['filteredAlarmResourceCount']>[0])
  }

  beforeEach(() => call.mockReset())

  it('counts existing instances matching only the bare-metal resource label', async () => {
    call.mockResolvedValue({ results: [{ total: 1 }] })

    await expect(
      count([
        { uuid: 'label-1', key: 'CPUNum', operator: 'Equal', value: '1' },
        {
          uuid: 'label-2',
          key: 'BaremetalVMUuid',
          operator: 'Regex',
          value: 'bm-host-uuid| removed-host-uuid |'
        }
      ])
    ).resolves.toBe(1)
    expect(call).toHaveBeenCalledWith(
      "count BaremetalInstance where uuid in ('bm-host-uuid','removed-host-uuid')"
    )
  })

  it.each([undefined, '', '|| '])('returns zero for an empty binding (%s)', async value => {
    const labels =
      value === undefined
        ? undefined
        : [{ uuid: 'label-1', key: 'BaremetalVMUuid', operator: 'Regex', value }]

    await expect(count(labels)).resolves.toBe(0)
    expect(call).not.toHaveBeenCalled()
  })
})
