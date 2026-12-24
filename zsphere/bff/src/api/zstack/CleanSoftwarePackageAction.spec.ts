import { CleanSoftwarePackageAction } from './CleanSoftwarePackageAction'

describe('CleanSoftwarePackageAction', () => {
  it('uses sessionId from action info when there is no request context', async () => {
    const action = new CleanSoftwarePackageAction() as any

    action.context = undefined
    action.webhookCallbackService = {
      set: jest.fn(),
      remove: jest.fn()
    }
    action.zsHttpService = {
      delete: jest.fn().mockResolvedValue({
        status: 200,
        data: {}
      })
    }
    action.recordStart = jest.fn().mockResolvedValue({ apiId: 'api-record-1' })
    action.recordSuccess = jest.fn().mockResolvedValue(undefined)

    await action.call(
      { uuid: 'software-package-1' },
      {
        sessionId: 'session-1',
        actionId: 'action-1',
        apiId: 'api-1',
        taskId: 'task-1'
      }
    )

    expect(action.zsHttpService.delete).toHaveBeenCalledWith(
      '/software-package/software-package-1',
      expect.objectContaining({
        sessionId: 'session-1',
        actionId: 'action-1',
        apiId: 'api-1'
      })
    )
  })
})
