import LongJobExtend from './long-job-extend'

const createService = (submitError?: unknown) => {
  const response = jest.fn()
  const record = jest.fn().mockResolvedValue(undefined)
  const service = new LongJobExtend()
  Object.assign(service, {
    _context: { req: { headers: { 'x-session-id': 'session-1' } } },
    pubSubService: { response },
    record,
    recordActionService: {
      recordActionFailed: jest.fn().mockResolvedValue(undefined),
      recordActionStart: jest.fn().mockResolvedValue(undefined),
      recordTaskFailed: jest.fn().mockResolvedValue(undefined),
      recordTaskStart: jest.fn().mockResolvedValue(undefined)
    },
    submitLongJobAction: {
      call: submitError === undefined
        ? jest.fn().mockResolvedValue({ inventory: { apiId: 'api-1', uuid: 'job-1' } })
        : jest.fn().mockRejectedValue(submitError)
    }
  })
  return { service, response, record }
}

const callUrlUpload = (service: LongJobExtend) => service.customCall(
  'Upload migration package',
  'APIUploadSoftwarePackageToBackupStorageMsg',
  JSON.stringify({ url: 'https://example.com/zmigrate.tar.gz' }),
  'action-1',
  'https://example.com/zmigrate.tar.gz',
  'MigrationService'
)

describe('migration upload failure propagation', () => {
  it('preserves the original error when failure notification also fails', async () => {
    const original = new Error('submission failed')
    const { service, response } = createService(original)
    response.mockImplementation(() => { throw new Error('subscriber unavailable') })
    const diagnostic = jest.spyOn(console, 'error').mockImplementation()
    try {
      await expect(callUrlUpload(service)).rejects.toBe(original)
      expect(response).toHaveBeenCalledWith(expect.objectContaining({
        actionId: 'action-1', state: 'fail', sessionId: 'session-1',
        error: JSON.stringify({ message: 'submission failed' })
      }))
    } finally {
      diagnostic.mockRestore()
    }
  })

  it('publishes the error message even when the error has circular metadata', async () => {
    const original = Object.assign(new Error('submission failed'), { metadata: {} })
    original.metadata = original
    const { service, response } = createService(original)
    await expect(callUrlUpload(service)).rejects.toBe(original)
    expect(response).toHaveBeenCalledWith(expect.objectContaining({
      error: JSON.stringify({ message: 'submission failed' })
    }))
  })

  it('rejects when the submitted job cannot be persisted', async () => {
    const original = new Error('record failed')
    const { service, response, record } = createService()
    record.mockRejectedValue(original)
    await expect(callUrlUpload(service)).rejects.toBe(original)
    expect(response).toHaveBeenCalledWith(expect.objectContaining({
      actionId: 'action-1', state: 'fail', error: JSON.stringify({ message: 'record failed' })
    }))
  })
})
