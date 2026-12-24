jest.mock('@/api/zstack/base/query-advance', () => ({ QueryAdvance: class {} }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({ ZStackApiBase: class {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class {} }))
jest.mock('dataloader', () => ({ default: jest.requireActual('dataloader') }))

import { Op } from '@/api/zstack/base/query-base'
import { SortDirectionValidValues } from '@/common/model/action-query.model'

import { ScsiLunQueryType } from '../scsi-lun.model'
import { ScsiLunQueryService } from './scsi-lun-query.service'

const scopeUuid = '11111111111111111111111111111111'
const excludedUuid = '22222222222222222222222222222222'

describe('managed RDM candidates', () => {
  let service: ScsiLunQueryService
  const transport = jest.fn()

  beforeEach(() => {
    service = new ScsiLunQueryService()
    Object.assign(service, { zqlService: { call: transport } })
    transport.mockResolvedValue({ results: [{ inventories: [] }, { total: 0 }] })
  })
  afterEach(() => jest.resetAllMocks())

  it.each([
    [ScsiLunQueryType.GetScsiLunCandidatesForAttachingZSVInstanceByHost, 'hostUuid'],
    [ScsiLunQueryType.GetScsiLunCandidatesForAttachingZSVInstanceByCluster, 'clusterUuid'],
    [ScsiLunQueryType.GetScsiLunCandidatesForAttachingVm, 'vmInstanceUuid']
  ] as const)(
    'restricts both the list and count to managed LUNs for %s',
    async (type, scopeKey) => {
      await service.queryList({
        type,
        extraConditions: [{ key: scopeKey, value: scopeUuid }],
        conditions: [{ key: 'uuid', op: Op.notIn, values: [excludedUuid] }],
        start: 20,
        limit: 10,
        sortBy: 'name',
        sortDirection: SortDirectionValidValues.asc
      })

      const statements = (transport.mock.calls[0][0] as string).split(';')
      expect(statements).toHaveLength(2)
      for (const sql of statements) {
        // Both target references must resolve to existing platform storage targets.
        expect(sql).toMatch(
          /uuid in \(query IscsiLun\.uuid where iscsiTargetUuid in \(query IscsiTarget\.uuid\)\)/
        )
        expect(sql).toMatch(
          /uuid in \(query FiberChannelLun\.uuid where fiberChannelStorageUuid in \(query FiberChannelStorage\.uuid\)\)/
        )
        expect(sql).toMatch(/IscsiTarget\.uuid\)\)\s+or\s+uuid in \(query FiberChannelLun/)
        expect(sql).toContain(scopeUuid)
        expect(sql).toContain(excludedUuid)
        if (scopeKey === 'vmInstanceUuid')
          expect(sql).toContain('GetScsiLunCandidatesForAttachingVm')
        else {
          expect(sql).toMatch(/state\s*=\s*'Enabled'/)
          expect(sql).toMatch(/wwid not in \(query sharedBlock\.diskUuid\)/)
        }
      }
      expect(statements[0]).toMatch(/order by name asc limit 10 offset 20/)
      expect(statements[1]).toMatch(/^count distinct\(ScsiLun\.wwid\)/)
      expect(statements[1]).not.toMatch(/\b(limit|offset)\b/)
    }
  )

  it.each([ScsiLunQueryType.Normal, ScsiLunQueryType.GetSharedBlockCandidate])(
    'does not impose RDM management filtering on %s',
    async type => {
      await service.queryList({
        type,
        conditions: [],
        extraConditions: [{ key: 'clusterUuid', value: scopeUuid }]
      })
      const sql: string = transport.mock.calls[0][0]
      expect(sql).not.toContain('IscsiTarget.uuid')
      expect(sql).not.toContain('FiberChannelStorage.uuid')
      if (type === ScsiLunQueryType.GetSharedBlockCandidate)
        expect(sql).toContain('GetSharedBlockCandidate')
    }
  )

  it('propagates a managed candidate query failure', async () => {
    const error = new Error('management node unavailable')
    transport.mockRejectedValue(error)
    await expect(
      service.queryList({
        type: ScsiLunQueryType.GetScsiLunCandidatesForAttachingZSVInstanceByHost,
        conditions: [],
        extraConditions: [{ key: 'hostUuid', value: scopeUuid }]
      })
    ).rejects.toBe(error)
  })
})
