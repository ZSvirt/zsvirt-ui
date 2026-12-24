import { BackupMode } from '@/common/enum'

export const DATABASE_BACKUP_RESOURCE_UUID = '7ae6456c0b01324dae6d4bef358a5772'
export const SCHEDULER_JOB_HISTORY_FULL_MODE_PATTERN = 'mode":"full'

type BackupDump = {
  mode?: string
  success?: boolean
  inventories?: Array<{ mode?: string }>
}

type SchedulerJobHistoryModeSource = {
  uuid?: string
  requestDump?: string
  resultDump?: string
  success?: boolean
  targetResourceUuid?: string
}

const parseDump = (
  dump: string | undefined,
  field: 'requestDump' | 'resultDump',
  uuid?: string
): BackupDump | undefined => {
  if (!dump) {
    return undefined
  }

  try {
    const parsed = JSON.parse(dump)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new TypeError('Expected a backup history object')
    }
    return parsed
  } catch (cause) {
    throw Object.assign(
      new Error(`Invalid scheduler job history ${field}${uuid ? ` (uuid=${uuid})` : ''}`),
      { cause }
    )
  }
}

const normalizeRequestMode = (mode?: string): BackupMode | undefined => {
  if (mode === BackupMode.full) {
    return BackupMode.full
  }

  if (mode === BackupMode.incremental) {
    return BackupMode.incremental
  }
}

export const getSchedulerJobHistoryMode = ({
  uuid,
  requestDump,
  resultDump,
  success,
  targetResourceUuid
}: SchedulerJobHistoryModeSource) => {
  if (targetResourceUuid === DATABASE_BACKUP_RESOURCE_UUID) {
    return BackupMode.full
  }

  const isRunning = resultDump === 'Running'
  const parsedResultDump = isRunning ? undefined : parseDump(resultDump, 'resultDump', uuid)
  const resultMode = parsedResultDump?.inventories?.[0]?.mode
  if (resultMode === BackupMode.full) {
    return BackupMode.full
  }

  if (resultMode === BackupMode.incremental) {
    return BackupMode.incremental
  }

  const requestMode = normalizeRequestMode(parseDump(requestDump, 'requestDump', uuid)?.mode)
  if (
    (isRunning || success === false || parsedResultDump?.success === false) &&
    requestMode === BackupMode.full
  ) {
    return BackupMode.full
  }

  return BackupMode.incremental
}
