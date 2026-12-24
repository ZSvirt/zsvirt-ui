import type { GetMetricLabelValueAction } from '@/api/zstack/GetMetricLabelValueAction'
import type { GetPrometheusMetricLabelValueAction } from '@/api/zstack/GetPrometheusMetricLabelValueAction'

jest.mock('@/api/zstack/ChangeAlarmStateAction', () => ({
  ChangeAlarmStateAction: class {}
}))
jest.mock('@/api/zstack/DeleteAlarmAction', () => ({ DeleteAlarmAction: class {} }))
jest.mock('@/api/zstack/GetMetricLabelValueAction', () => ({
  GetMetricLabelValueAction: class {}
}))
jest.mock('@/api/zstack/GetPrometheusMetricLabelValueAction', () => ({
  GetPrometheusMetricLabelValueAction: class {}
}))
jest.mock('@/base/action-service', () => ({ ActionService: class {} }))
jest.mock('./zwatch-alarm-query/zwatch-alarm-query.service', () => ({
  ZWatchAlarmQueryService: class {}
}))

import { ZWatchAlarmService } from './zwatch.alarm.service'

describe('ZWatchAlarmService.queryMetricLabelList', () => {
  function createService() {
    const service = new ZWatchAlarmService()
    const metricAction = { call: jest.fn() }
    const prometheusAction = { call: jest.fn() }
    service.getMetricLabelValueAction = metricAction as unknown as GetMetricLabelValueAction
    service.getPrometheusMetricLabelValueAction =
      prometheusAction as unknown as GetPrometheusMetricLabelValueAction
    return { service, metricAction, prometheusAction }
  }

  it('把单个资源过滤条件转换为底层 API 所需的 string[]', async () => {
    const { service, metricAction } = createService()
    metricAction.call.mockResolvedValue({ labels: [] })

    await service.queryMetricLabelList({
      namespace: 'ZStack/VM',
      metricName: 'DiskReadLatencyMilliseconds',
      labelNames: ['VMUuid', 'DiskName'],
      filterLabels: 'VMUuid=vm-uuid'
    })

    expect(metricAction.call).toHaveBeenCalledWith({
      namespace: 'ZStack/VM',
      metricName: 'DiskReadLatencyMilliseconds',
      labelNames: ['VMUuid', 'DiskName'],
      filterLabels: ['VMUuid=vm-uuid']
    })
  })

  it('把空过滤条件转换为空数组并保留单标签查询路径', async () => {
    const { service, prometheusAction } = createService()
    prometheusAction.call.mockResolvedValue({
      labelValues: { CPUNum: ['0', '1'] }
    })

    const result = await service.queryMetricLabelList({
      namespace: 'ZStack/Host',
      metricName: 'CPUReadyTimeMillisecondsByCPU',
      labelNames: ['CPUNum'],
      filterLabels: '   '
    })

    expect(prometheusAction.call).toHaveBeenCalledWith({
      namespace: 'ZStack/Host',
      metricName: 'CPUReadyTimeMillisecondsByCPU',
      labelNames: ['CPUNum'],
      filterLabels: []
    })
    expect(result).toEqual({ labels: [{ CPUNum: '0' }, { CPUNum: '1' }] })
  })

  it('原样抛出底层标签查询失败', async () => {
    const { service, metricAction } = createService()
    const failure = new Error('label query failed')
    metricAction.call.mockRejectedValue(failure)

    await expect(
      service.queryMetricLabelList({
        namespace: 'ZStack/VM',
        metricName: 'VCPUReadyTimeMilliseconds',
        labelNames: ['VMUuid', 'VCPUId'],
        filterLabels: 'VMUuid=vm-uuid'
      })
    ).rejects.toBe(failure)
  })
})
