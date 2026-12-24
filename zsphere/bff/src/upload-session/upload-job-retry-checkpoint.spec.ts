import { UploadJobRetryService } from './upload-job-retry.service'
import { UploadSessionDto, UploadSessionService } from './upload-session.service'

jest.mock('@nestjs/sequelize', () => ({ InjectModel: () => () => undefined }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class ZQLService {} }))
jest.mock('@/api/zstack/CleanSoftwarePackageAction', () => ({
  CleanSoftwarePackageAction: class CleanSoftwarePackageAction {}
}))
jest.mock('@/api/zstack/CleanUpgradeSoftwarePackageAction', () => ({
  CleanUpgradeSoftwarePackageAction: class CleanUpgradeSoftwarePackageAction {}
}))
jest.mock('@/api/zstack/QueryLongJobAction', () => ({ QueryLongJobAction: class QueryLongJobAction {} }))
jest.mock('@/api/zstack/QueryGlobalConfigAction', () => ({
  QueryGlobalConfigAction: class QueryGlobalConfigAction {}
}))
jest.mock('@/api/zstack/SubmitLongJobAction', () => ({ SubmitLongJobAction: class SubmitLongJobAction {} }))
jest.mock('@/common/record-action/record-action.service', () => ({
  RecordActionService: class RecordActionService {}
}))
jest.mock('@/model/resumable-upload-session.model', () => ({
  ZsResumableUploadSession: class ZsResumableUploadSession {}
}))
jest.mock('@/model/zs-action.model', () => ({ ZsAction: class ZsAction {} }))
jest.mock('@/model/zs-long-job.model', () => ({ ZsLongJob: class ZsLongJob {} }))
jest.mock('@/model/zs-session.model', () => ({ ZsSession: class ZsSession {} }))
jest.mock('./upload-offset-resolver.service', () => ({
  UploadOffsetResolverService: class UploadOffsetResolverService {}
}))
jest.mock('@/utils', () => ({ genUuid: () => 'retry-action' }))
jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: { stringify: jest.fn() },
  ZOp: { like: 'like' }
}))

const createHarness = (jobName: string) => {
  const initial: UploadSessionDto = {
    sessionId: 'session-1',
    userUuid: 'user-1',
    accountUuid: 'account-1',
    uploadType: 'migrationServicePackage',
    hash: 'hash-1',
    longJobUuid: 'old-job',
    artifactUuid: 'old-upload-artifact',
    uploadUrl: 'http://example.com/old-upload',
    jobName,
    jobData: JSON.stringify({ softwarePackageUuid: 'installed-package', url: 'upload://upgrade.tgz' }),
    status: 'RETRY_WAITING',
    retryStatus: 'RETRY_WAITING',
    retryCount: 0,
    maxRetryCount: 5,
    offset: 100,
    resumable: true,
    fileAvailable: true,
    fileAvailableUntil: new Date(Date.now() + 3_600_000),
    nextRetryAt: new Date(Date.now() - 1_000),
    expiresAt: new Date(Date.now() + 3_600_000)
  }
  const state: Record<string, unknown> = { ...initial }
  const row = {
    ...state,
    update: jest.fn(async (changes: Record<string, unknown>) => {
      Object.assign(state, changes)
      Object.assign(row, changes)
      return row
    }),
    get: () => ({ ...state })
  }
  const associations: Record<string, unknown>[] = []
  const zsLongJobModel = {
    create: jest.fn(async (data: Record<string, unknown>) => {
      associations.push(data)
      return data
    }),
    findOne: jest.fn(async ({ where }: { where: { longJobUuid: string } }) =>
      associations.find(job => job.longJobUuid === where.longJobUuid)
    )
  }
  const submit = { call: jest.fn().mockResolvedValue({ inventory: { uuid: 'new-job', apiId: 'api-id' } }) }
  const actions = {
    recordActionStart: jest.fn().mockResolvedValue(undefined),
    recordTaskStart: jest.fn().mockResolvedValue(undefined),
    recordActionFailed: jest.fn().mockResolvedValue(undefined),
    recordTaskFailed: jest.fn().mockResolvedValue(undefined)
  }
  const query = { call: jest.fn() }
  const clean = { call: jest.fn().mockResolvedValue(undefined) }
  const cleanUpgrade = { call: jest.fn().mockResolvedValue(undefined) }
  // The test doubles implement only the dependency methods exercised by retry orchestration.
  type Dependencies = ConstructorParameters<typeof UploadJobRetryService>
  const submitDependency = submit as unknown as Dependencies[0]
  const actionDependency = actions as unknown as Dependencies[1]
  const modelDependency = zsLongJobModel as unknown as Dependencies[2]
  const createService = () => {
    const retry = new UploadJobRetryService(submitDependency, actionDependency, modelDependency)
    Object.assign(retry, {
      queryLongJobAction: query,
      queryGlobalConfigAction: {
        call: jest.fn().mockResolvedValue({ inventories: [{ value: '60' }] })
      },
      cleanSoftwarePackageAction: clean,
      cleanUpgradeSoftwarePackageAction: cleanUpgrade
    })
    const service = new UploadSessionService()
    Object.assign(service, {
      uploadJobRetryService: retry,
      uploadSessionModel: {
        findAll: jest.fn(async () => state.status === 'RETRY_WAITING' ? [row] : [])
      }
    })
    return service
  }
  return { state, row, associations, zsLongJobModel, submit, actions, query, clean, cleanUpgrade, createService }
}

const readyTarget = {
  inventories: [{
    uuid: 'new-job',
    state: 'Running',
    jobResult: JSON.stringify({
      inventory: {
        uuid: 'new-artifact',
        softwarePackageUploadUrl: 'http://example.com/new-upload'
      }
    })
  }]
}

const advanceToRetry = (state: Record<string, unknown>) => {
  const nextRetryAt = state.nextRetryAt
  if (!(nextRetryAt instanceof Date)) throw new Error('Expected a scheduled retry')
  jest.setSystemTime(nextRetryAt)
}

describe('upload replacement checkpoint', () => {
  afterEach(() => jest.useRealTimers())

  it.each([
    { jobName: 'APIUploadSoftwarePackageToBackupStorageMsg', upgrade: false },
    { jobName: 'APIUploadAndExecuteSoftwareUpgradePackageMsg', upgrade: true }
  ])('resumes $jobName after query error and timeout without resubmitting', async ({ jobName, upgrade }) => {
    jest.useFakeTimers()
    const harness = createHarness(jobName)
    const { state, associations, submit, actions, query, clean, cleanUpgrade, createService } = harness
    query.call
      .mockImplementationOnce(async () => {
        expect(state.longJobUuid).toBe('new-job')
        expect(state.previousLongJobUuid).toBe('old-job')
        expect(associations).toHaveLength(1)
        expect(state.artifactUuid).toBeNull()
        expect(state.uploadUrl).toBeNull()
        throw new Error('query unavailable')
      })
      .mockImplementationOnce(async () => {
        jest.setSystemTime(Date.now() + 49_000)
        return { inventories: [{ uuid: 'new-job', state: 'Waiting' }] }
      })
      .mockResolvedValueOnce(readyTarget)

    await createService().processRetryWaitingSessions()
    expect(state).toMatchObject({
      longJobUuid: 'new-job',
      previousLongJobUuid: 'old-job',
      status: 'RETRY_WAITING',
      errorReason: 'query unavailable'
    })
    advanceToRetry(state)
    await createService().processRetryWaitingSessions()
    expect(state.status).toBe('RETRY_WAITING')
    expect(String(state.errorReason)).toMatch(/timed out|timeout/i)
    expect(state.longJobUuid).toBe('new-job')
    advanceToRetry(state)
    await createService().processRetryWaitingSessions()

    expect(state).toMatchObject({
      status: 'RETRY_READY',
      longJobUuid: 'new-job',
      previousLongJobUuid: 'old-job',
      replacedFromLongJobUuid: 'old-job',
      rootSessionId: 'old-job',
      artifactUuid: 'new-artifact',
      uploadUrl: 'http://example.com/new-upload',
      offset: 0,
      errorReason: null,
      retryOwner: null,
      retryLockedUntil: null
    })
    expect(submit.call).toHaveBeenCalledTimes(1)
    expect(submit.call.mock.calls[0][0].jobData).toBe(state.jobData)
    expect(JSON.parse(String(state.jobData)).softwarePackageUuid).toBe('installed-package')
    expect(upgrade ? cleanUpgrade.call : clean.call).toHaveBeenCalledTimes(1)
    expect(upgrade ? clean.call : cleanUpgrade.call).not.toHaveBeenCalled()
    expect((upgrade ? cleanUpgrade : clean).call).toHaveBeenCalledWith(
      { uuid: 'old-upload-artifact' },
      { sessionId: 'session-1', taskId: 'retry-action', actionId: 'retry-action' },
      true
    )
    expect(query.call).toHaveBeenCalledTimes(3)
    expect(query.call).toHaveBeenNthCalledWith(3,
      { conditions: [{ key: 'uuid', value: 'new-job' }] },
      { sessionId: 'session-1' }, false)
    expect(associations).toHaveLength(1)
    expect(associations[0]).toMatchObject({
      longJobUuid: 'new-job', clientJobUuid: 'retry-action', data: state.jobData
    })
    expect(actions.recordActionStart).toHaveBeenCalledTimes(1)
    expect(actions.recordActionFailed).not.toHaveBeenCalled()
    expect(actions.recordTaskFailed).not.toHaveBeenCalled()
  })

  it.each(['long-job', 'session'])('stops automatic retry when %s association persistence fails', async failure => {
    jest.useFakeTimers()
    const harness = createHarness('APIUploadAndExecuteSoftwareUpgradePackageMsg')
    if (failure === 'long-job') {
      harness.zsLongJobModel.create.mockRejectedValueOnce(new Error('database unavailable'))
    } else {
      const persist = harness.row.update.getMockImplementation()!
      harness.row.update.mockImplementation(async changes => {
        if (changes.longJobUuid === 'new-job') throw new Error('database unavailable')
        return persist(changes)
      })
    }
    await harness.createService().processRetryWaitingSessions()
    expect(harness.state.status).toBe('RETRY_EXHAUSTED')
    expect(harness.state.nextRetryAt).toBeNull()
    expect(String(harness.state.errorReason)).toContain('new-job')
    expect(String(harness.state.errorReason)).toContain('database unavailable')
    await harness.createService().processRetryWaitingSessions()
    expect(harness.submit.call).toHaveBeenCalledTimes(1)
    expect(harness.query.call).not.toHaveBeenCalled()
  })

  it('stops automatic resubmission when a successful response omits the long job UUID', async () => {
    jest.useFakeTimers()
    const harness = createHarness('APIUploadAndExecuteSoftwareUpgradePackageMsg')
    harness.submit.call.mockResolvedValueOnce({ inventory: { apiId: 'submitted-api' } })
    await harness.createService().processRetryWaitingSessions()
    expect(harness.state.status).toBe('RETRY_EXHAUSTED')
    expect(String(harness.state.errorReason)).toContain('submitted-api')
    await harness.createService().processRetryWaitingSessions()
    expect(harness.submit.call).toHaveBeenCalledTimes(1)
    expect(harness.query.call).not.toHaveBeenCalled()
  })
})
