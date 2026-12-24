jest.mock('dataloader', () => ({ __esModule: true, default: jest.requireActual('dataloader') }))

import { IpService } from './ip.service'

function setup(ipAddressOwners: { uuid: string }[]) {
  const service = new IpService()
  const query = jest.fn().mockResolvedValue({ results: [{ inventories: ipAddressOwners }] })
  const statistics = [{ ip: '192.0.2.3' }]
  const queryStatistics = jest.fn().mockResolvedValue({ ipStatistics: statistics, total: 1 })
  Object.assign(service, {
    zqlService: { call: query },
    getL3NetworkIpStatisticAction: { call: queryStatistics }
  })
  return { service, query, queryStatistics, statistics }
}

describe('IP statistics for public networks', () => {
  it('omits IP records for a hidden network requested by an old UUID', async () => {
    const { service, query, queryStatistics } = setup([])

    await expect(
      service.getL3NetworkIpStatistic({
        conditions: [{ key: 'l3NetworkUuid', value: 'hidden-network' }]
      })
    ).resolves.toEqual({ list: [], total: 0 })
    expect(query).toHaveBeenCalledWith(
      expect.stringMatching(
        /uuid\s*=\s*'hidden-network'.*uuid not in \(query PortGroup\.uuid where vSwitch\.vSwitchType\s*=\s*'ZNS'\)/
      )
    )
    expect(queryStatistics).not.toHaveBeenCalled()
  })

  it('returns existing IP records for an ordinary network', async () => {
    const { service, queryStatistics, statistics } = setup([{ uuid: 'ordinary-network' }])

    await expect(
      service.getL3NetworkIpStatistic({
        conditions: [{ key: 'l3NetworkUuid', value: 'ordinary-network' }],
        limit: 20
      })
    ).resolves.toEqual({ list: statistics, total: 1 })
    expect(queryStatistics).toHaveBeenCalledWith(
      expect.objectContaining({ l3NetworkUuid: 'ordinary-network', limit: 20 })
    )
  })
})
