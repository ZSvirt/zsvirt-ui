import { SchedulerType } from '@/zsphere-administration/scheduler-trigger/scheduler-trigger.model'

import { UpdateResourceBackupJobStrategyService } from './update-resource-backup-job-strategy'

jest.mock('@/base/action-service', () => ({ ActionService: class ActionService {} }))
jest.mock('@/api/zstack/base/action-advance', () => ({ ActionAdvance: class ActionAdvance {} }))
jest.mock('@/api/zstack/base/query-advance', () => ({ QueryAdvance: class QueryAdvance {} }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({ ZStackApiBase: class ZStackApiBase {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class ZQLService {} }))
jest.mock('@/zsphere-administration/scheduler-job/scheduler-job.model', () => ({
  Parameters: class Parameters {}
}))

type StrategyInput = Parameters<
  UpdateResourceBackupJobStrategyService['updateResourceBackupJobStrategy']
>[0]
type StrategyPayload = StrategyInput['payload'][number]
type JobParameters = StrategyPayload['parameters']

interface FixtureOptions {
  linked: string[]
  fullReference: string
  unlinked?: string[]
}

function createFixture({ linked, fullReference, unlinked = [] }: FixtureOptions) {
  const service = new UpdateResourceBackupJobStrategyService()
  const triggers = new Set([...linked, ...unlinked])
  const associations = new Set(linked)
  let groupParameters: JobParameters = { fullBackupTriggerUuid: fullReference }
  const jobs = new Map(['child-a', 'child-b'].map(uuid => [uuid, { ...groupParameters }]))
  let sequence = 0
  let execute: (payload: StrategyPayload, taskId: string) => Promise<unknown>

  const remove = jest.fn(async ({ schedulerTriggerUuid }: { schedulerTriggerUuid: string }) => {
    if (!triggers.has(schedulerTriggerUuid)) {
      throw new Error('SYS.1003 SchedulerTriggerVO not found')
    }
    if (!associations.delete(schedulerTriggerUuid)) {
      throw new Error('Trigger is not associated with this group')
    }
  })
  Object.assign(service, {
    actionHelper: (_input: StrategyInput, _type: string, action: typeof execute) => {
      execute = action
    },
    zqlService: { call: async () => ({ results: [] }) },
    querySchedulerJobGroupAction: {
      call: async () => ({
        inventories: [
          {
            name: 'backup-plan',
            triggersUuid: [...associations],
            jobsUuid: [...jobs.keys()],
            jobData: JSON.stringify({ ...groupParameters, backupStorageUuids: [] })
          }
        ]
      })
    },
    removeSchedulerJobGroupFromSchedulerTriggerAction: { call: remove },
    deleteSchedulerTriggerAction: {
      call: async ({ uuid }: { uuid: string }) => {
        if (associations.has(uuid)) {
          throw new Error('Trigger is still associated')
        }
        if (!triggers.delete(uuid)) {
          throw new Error('SYS.1003 SchedulerTriggerVO not found')
        }
      }
    },
    createSchedulerTriggerAction: {
      call: async () => {
        const uuid = `new-trigger-${++sequence}`
        triggers.add(uuid)
        return { inventory: { uuid } }
      }
    },
    addSchedulerJobGroupToSchedulerTriggerAction: {
      call: async ({ schedulerTriggerUuid }: { schedulerTriggerUuid: string }) => {
        if (!triggers.has(schedulerTriggerUuid)) {
          throw new Error('Trigger does not exist')
        }
        associations.add(schedulerTriggerUuid)
      }
    },
    updateSchedulerJobGroupAction: {
      call: async ({ parameters }: { parameters: JobParameters }) => {
        groupParameters = { ...parameters }
      }
    },
    updateSchedulerJobAction: {
      call: async ({ uuid, parameters }: { uuid: string; parameters: JobParameters }) => {
        jobs.set(uuid, { ...parameters })
      }
    }
  })

  return {
    triggers,
    associations,
    jobs,
    remove,
    get groupParameters() {
      return groupParameters
    },
    async update(customFull = false) {
      const payload: StrategyPayload = {
        uuid: 'group',
        parameters: { retentionValue: '3' },
        incrementalTriggers: [{ schedulerType: SchedulerType.cron, cron: '0 0 2 ? * WED' }],
        ...(customFull
          ? {
              fullTrigger: { schedulerType: SchedulerType.cron, cron: '0 0 3 ? * SUN' }
            }
          : {})
      }
      service.updateResourceBackupJobStrategy({
        action: { actionId: 'action', total: 1 },
        payload: [payload]
      })
      return execute(payload, 'task')
    }
  }
}

describe('backup strategy trigger replacement', () => {
  it.each([
    { scenario: 'normal incremental', linked: ['incremental'], fullReference: '' },
    { scenario: 'normal custom full', linked: ['incremental', 'full'], fullReference: 'full' },
    { scenario: 'deleted full trigger', linked: ['incremental'], fullReference: 'deleted-full' },
    {
      scenario: 'retry after partial removal',
      linked: [],
      fullReference: 'deleted-full',
      unlinked: ['orphan-incremental']
    },
    {
      scenario: 'unrelated unlinked full reference',
      linked: ['incremental'],
      fullReference: 'unlinked-full',
      unlinked: ['unlinked-full']
    }
  ])('replaces $scenario with a default strategy', async options => {
    const fixture = createFixture(options)

    await fixture.update()

    expect(fixture.associations).toEqual(new Set(['new-trigger-1']))
    expect(fixture.triggers).toEqual(new Set(['new-trigger-1', ...(options.unlinked ?? [])]))
    expect(fixture.groupParameters).toMatchObject({
      fullBackupTriggerUuid: '',
      backupStorageUuids: '',
      retentionValue: '3'
    })
    expect([...fixture.jobs.values()]).toEqual([fixture.groupParameters, fixture.groupParameters])
  })

  it('replaces a stale reference with a newly associated custom full trigger', async () => {
    const fixture = createFixture({ linked: ['incremental'], fullReference: 'deleted-full' })

    await fixture.update(true)

    expect(fixture.associations).toEqual(new Set(['new-trigger-1', 'new-trigger-2']))
    expect(fixture.triggers).toEqual(fixture.associations)
    expect(fixture.groupParameters.fullBackupTriggerUuid).toBe('new-trigger-1')
    expect([...fixture.jobs.values()]).toEqual([fixture.groupParameters, fixture.groupParameters])
  })

  it('propagates an actual removal failure without reporting a successful parameter update', async () => {
    const fixture = createFixture({ linked: ['incremental'], fullReference: '' })
    const error = new Error('Permission denied')
    fixture.remove.mockRejectedValueOnce(error)

    await expect(fixture.update()).rejects.toBe(error)

    expect(fixture.associations).toEqual(new Set(['incremental']))
    expect(fixture.triggers).toEqual(new Set(['incremental']))
    expect(fixture.groupParameters).toEqual({ fullBackupTriggerUuid: '' })
    expect([...fixture.jobs.values()]).toEqual([
      { fullBackupTriggerUuid: '' },
      { fullBackupTriggerUuid: '' }
    ])
  })
})
