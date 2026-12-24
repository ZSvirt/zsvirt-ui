jest.mock('@/upload-session/upload-session.service', () => ({
  UploadSessionService: class UploadSessionService {}
}))

jest.mock('@/api/zstack/UploadPlatformServicePackageAction', () => ({
  UploadPlatformServicePackageAction: class UploadPlatformServicePackageAction {}
}))

import { UploadPlatformServicePackageExecutor } from '../action/upload/upload-platform-service-package.executor'

describe('UploadPlatformServicePackageExecutor session commands', () => {
  function createExecutor() {
    const uploadSessionService = {
      acknowledgeChunk: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined)
    }
    const executor = new UploadPlatformServicePackageExecutor()
    Object.assign(executor as unknown as Record<string, unknown>, {
      uploadSessionService
    })

    return {
      executor,
      uploadSessionService
    }
  }

  it('delegates chunk acknowledgement using explicit session state inputs', async () => {
    const { executor, uploadSessionService } = createExecutor()

    await executor.acknowledgeChunk('session-1', 'long-job-1', {
      start: 0,
      end: 100
    })

    expect(uploadSessionService.acknowledgeChunk).toHaveBeenCalledWith('session-1', 'long-job-1', {
      start: 0,
      end: 100
    })
  })

  it('keeps completion as a void session status update', async () => {
    const { executor, uploadSessionService } = createExecutor()
    uploadSessionService.update.mockResolvedValue(null)

    await expect(executor.complete('session-1', 'long-job-1')).resolves.toBeUndefined()

    expect(uploadSessionService.update).toHaveBeenCalledWith('session-1', 'long-job-1', {
      status: 'COMPLETED'
    })
  })
})
