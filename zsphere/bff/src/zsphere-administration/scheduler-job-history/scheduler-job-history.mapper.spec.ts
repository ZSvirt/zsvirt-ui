import { BackupMode } from '@/common/enum'

import {
  DATABASE_BACKUP_RESOURCE_UUID,
  getSchedulerJobHistoryMode
} from './scheduler-job-history.mapper'

describe('getSchedulerJobHistoryMode', () => {
  it.each([
    [BackupMode.full, BackupMode.full],
    [BackupMode.incremental, BackupMode.incremental],
    [BackupMode.auto, BackupMode.incremental]
  ])('resolves a running %s backup without parsing its status as JSON', (mode, expected) => {
    expect(
      getSchedulerJobHistoryMode({
        requestDump: JSON.stringify({ mode }),
        resultDump: 'Running'
      })
    ).toBe(expected)
  })

  it('still rejects a malformed request while the backup is running', () => {
    expect(() =>
      getSchedulerJobHistoryMode({
        uuid: 'running-history',
        requestDump: '{',
        resultDump: 'Running'
      })
    ).toThrow('Invalid scheduler job history requestDump (uuid=running-history)')
  })

  it('uses requestDump mode for failed full backup histories without inventories', () => {
    expect(
      getSchedulerJobHistoryMode({
        requestDump: JSON.stringify({ mode: BackupMode.full }),
        resultDump: JSON.stringify({
          success: false,
          error: { code: 'SYS.1006' }
        })
      })
    ).toBe(BackupMode.full)
  })

  it('keeps database backup histories as full backups', () => {
    expect(
      getSchedulerJobHistoryMode({
        targetResourceUuid: DATABASE_BACKUP_RESOURCE_UUID,
        resultDump: JSON.stringify({
          success: false,
          error: { code: 'SYS.1006' }
        })
      })
    ).toBe(BackupMode.full)
  })

  it('falls back to resultDump inventory mode for auto backup requests', () => {
    expect(
      getSchedulerJobHistoryMode({
        requestDump: JSON.stringify({ mode: BackupMode.auto }),
        resultDump: JSON.stringify({
          inventories: [{ mode: BackupMode.full }]
        })
      })
    ).toBe(BackupMode.full)
  })

  it('prefers resultDump inventory mode over requestDump mode when inventories exist', () => {
    expect(
      getSchedulerJobHistoryMode({
        requestDump: JSON.stringify({ mode: BackupMode.full }),
        success: true,
        resultDump: JSON.stringify({
          inventories: [{ mode: BackupMode.incremental }, { mode: BackupMode.full }]
        })
      })
    ).toBe(BackupMode.incremental)
  })

  it('returns incremental when no full mode evidence exists', () => {
    expect(
      getSchedulerJobHistoryMode({
        requestDump: JSON.stringify({ mode: BackupMode.auto }),
        resultDump: JSON.stringify({
          inventories: [{ mode: BackupMode.incremental }]
        })
      })
    ).toBe(BackupMode.incremental)
  })

  it('fails explicitly for malformed dumps without exposing the dump', () => {
    expect(() =>
      getSchedulerJobHistoryMode({
        uuid: 'history-1',
        requestDump: '{',
        resultDump: '{'
      })
    ).toThrow('Invalid scheduler job history resultDump (uuid=history-1)')
  })

  it('retains the parse error as cause', () => {
    try {
      getSchedulerJobHistoryMode({ requestDump: '{' })
      throw new Error('Expected malformed history to fail')
    } catch (error) {
      expect(error).toMatchObject({ cause: expect.any(SyntaxError) })
    }
  })

  it.each(['null', '[]', '1'])('rejects a non-object dump: %s', resultDump => {
    expect(() => getSchedulerJobHistoryMode({ resultDump })).toThrow(
      'Invalid scheduler job history resultDump'
    )
  })
})
