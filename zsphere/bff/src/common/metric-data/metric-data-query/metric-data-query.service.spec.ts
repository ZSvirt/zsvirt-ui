import type { ZQLService } from '@/api/zstack/base/zql-query'

import { GetMetricDataQueryType } from '../metric-data.model'
import { MetricDataQueryService } from './metric-data-query.service'

jest.mock('../metric-data.model', () => ({
  GetMetricDataQueryType: {
    Host: 'Host',
    GetHostMultiPathMetric: 'GetHostMultiPathMetric'
  }
}))

jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: {
    stringify: jest.fn().mockReturnValue('query Host.uuid return with zwatch;')
  },
  QueryConditionTranslator: {
    translate: jest.fn()
  }
}))

const RESULT_NAME = 'zwatch-test-metric'
const START_TIME = 100
const END_TIME = 120
const PERIOD = 10

const METRICS_WITHOUT_MISSING_SAMPLE_ZERO_FILL = [
  'CPUReadyTimeMilliseconds',
  'CPUReadinessPercent',
  'CPUReadyTimeMillisecondsByCPU',
  'VCPUReadyTimeMilliseconds',
  'VCPUReadinessPercent',
  'DiskReadLatencyMilliseconds',
  'DiskWriteLatencyMilliseconds',
  'DiskAverageReadLatencyMilliseconds',
  'DiskAverageWriteLatencyMilliseconds',
  'NetworkReceiveDroppedPackets',
  'NetworkTransmitDroppedPackets'
]

interface MetricSample {
  time: number
  value: number
  labels?: Record<string, string>
}

function buildService(samples: MetricSample[]) {
  const service = new MetricDataQueryService()
  const zqlService = {
    call: jest.fn().mockResolvedValue({
      results: [
        {
          returnWith: {
            [RESULT_NAME]: samples
          }
        }
      ]
    })
  }

  service.zqlService = zqlService as unknown as ZQLService

  return { service, zqlService }
}

async function queryMetric(
  service: MetricDataQueryService,
  metricName: string,
  labelKey = '',
  labelValues: string[] = []
) {
  return service.query({
    type: GetMetricDataQueryType.Host,
    tableName: 'Host',
    zqlCondition: {},
    zwatchList: [],
    metricList: [
      {
        resultName: RESULT_NAME,
        metricName,
        startTime: START_TIME,
        endTime: END_TIME,
        period: PERIOD,
        labelKey,
        labelValues
      }
    ]
  })
}

describe('MetricDataQueryService', () => {
  it.each([
    'DiskUsedCapacityInPercent',
    'DiskFreeCapacityInPercent',
    'DiskUsedCapacityInBytes',
    'DiskFreeCapacityInBytes'
  ])('keeps only collected disk history for %s after sampling stops', async metricName => {
    const { service } = buildService([
      { time: START_TIME, value: 35, labels: { DiskDeviceLetter: 'C:' } },
      { time: START_TIME + PERIOD, value: 0, labels: { DiskDeviceLetter: 'E:' } }
    ])

    await expect(
      queryMetric(service, metricName, 'DiskDeviceLetter', ['C:', 'E:'])
    ).resolves.toEqual([
      {
        metricName,
        time: START_TIME * 1000,
        value: 35,
        type: `C:-${metricName}`,
        label: 'C:'
      },
      {
        metricName,
        time: (START_TIME + PERIOD) * 1000,
        value: 0,
        type: `E:-${metricName}`,
        label: 'E:'
      }
    ])
  })

  it.each(METRICS_WITHOUT_MISSING_SAMPLE_ZERO_FILL)(
    'does not zero-fill a missing sample for %s',
    async metricName => {
      const { service } = buildService([
        { time: START_TIME, value: 1 },
        { time: END_TIME, value: 3 }
      ])

      await expect(queryMetric(service, metricName)).resolves.toEqual([
        {
          metricName,
          time: START_TIME * 1000,
          value: 1,
          type: metricName
        },
        {
          metricName,
          time: END_TIME * 1000,
          value: 3,
          type: metricName
        }
      ])
    }
  )

  it('does not create zero samples when a device sample is missing', async () => {
    const metricName = 'DiskReadLatencyMilliseconds'
    const { service } = buildService([
      { time: START_TIME, value: 10, labels: { DiskName: 'disk-a' } },
      { time: START_TIME, value: 20, labels: { DiskName: 'disk-b' } },
      { time: START_TIME + PERIOD, value: 11, labels: { DiskName: 'disk-a' } },
      { time: END_TIME, value: 12, labels: { DiskName: 'disk-a' } },
      { time: END_TIME, value: 22, labels: { DiskName: 'disk-b' } }
    ])

    const result = await queryMetric(service, metricName, 'DiskName', ['disk-a', 'disk-b'])

    expect(result).toEqual([
      {
        metricName,
        time: START_TIME * 1000,
        value: 10,
        type: `disk-a-${metricName}`,
        label: 'disk-a'
      },
      {
        metricName,
        time: (START_TIME + PERIOD) * 1000,
        value: 11,
        type: `disk-a-${metricName}`,
        label: 'disk-a'
      },
      {
        metricName,
        time: END_TIME * 1000,
        value: 12,
        type: `disk-a-${metricName}`,
        label: 'disk-a'
      },
      {
        metricName,
        time: START_TIME * 1000,
        value: 20,
        type: `disk-b-${metricName}`,
        label: 'disk-b'
      },
      {
        metricName,
        time: END_TIME * 1000,
        value: 22,
        type: `disk-b-${metricName}`,
        label: 'disk-b'
      }
    ])
  })

  it('keeps a real zero-valued sample', async () => {
    const metricName = 'CPUReadinessPercent'
    const { service } = buildService([
      { time: START_TIME, value: 1 },
      { time: START_TIME + PERIOD, value: 0 },
      { time: END_TIME, value: 3 }
    ])

    const result = await queryMetric(service, metricName)

    expect(result).toContainEqual({
      metricName,
      time: (START_TIME + PERIOD) * 1000,
      value: 0,
      type: metricName
    })
  })

  it('continues to zero-fill missing samples for existing metrics', async () => {
    const metricName = 'CPUUtilization'
    const { service } = buildService([
      { time: START_TIME, value: 1 },
      { time: END_TIME, value: 3 }
    ])

    const result = await queryMetric(service, metricName)

    expect(result).toContainEqual({
      metricName,
      time: (START_TIME + PERIOD) * 1000,
      value: 0,
      type: metricName
    })
  })

  it('returns an empty list when the metric has no samples', async () => {
    const { service } = buildService([])

    await expect(queryMetric(service, 'CPUReadinessPercent')).resolves.toEqual([])
  })
})
