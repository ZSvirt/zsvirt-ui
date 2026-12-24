import { SubmitLongJobAction } from './SubmitLongJobAction'
import { WebhookCallbackService } from './base/webhook-callback.service'

const flushPromises = () => new Promise(resolve => setImmediate(resolve))

describe('SubmitLongJobAction', () => {
  afterEach(() => {
    const globalAny: any = global
    globalAny.webhookCallbackServiceCallList = []
  })

  it('does not emit unhandled rejection when webhook fails before initial post resolves', async () => {
    const action = new SubmitLongJobAction() as any
    const webhookCallbackService = new WebhookCallbackService()
    let resolvePost: (value: unknown) => void
    const postPromise = new Promise(resolve => {
      resolvePost = resolve
    })
    const unhandledRejection = jest.fn()

    action.webhookCallbackService = webhookCallbackService
    action.zsHttpService = {
      post: jest.fn(() => postPromise)
    }
    action.recordStart = jest.fn().mockResolvedValue({ apiId: 'api-record-1' })
    action.recordFailed = jest.fn().mockResolvedValue(undefined)
    action.recordSuccess = jest.fn().mockResolvedValue(undefined)

    process.on('unhandledRejection', unhandledRejection)

    try {
      const promise = action.call(
        {
          jobName: 'APIUploadSoftwarePackageToBackupStorageMsg',
          jobData: '{}'
        },
        {
          actionId: 'action-1',
          apiId: 'api-1',
          taskId: 'action-1'
        }
      )

      await flushPromises()
      webhookCallbackService.fail('api-1', {
        code: 'SYS.1000',
        description: 'path must not target system directories'
      })
      await flushPromises()
      resolvePost!({
        status: 202,
        data: {
          apiTimeout: 30000
        }
      })

      await expect(promise).rejects.toMatchObject({
        code: 'SYS.1000',
        name: 'apiError'
      })
      await flushPromises()

      expect(unhandledRejection).not.toHaveBeenCalled()
      expect(action.recordFailed).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'SYS.1000',
          name: 'apiError'
        }),
        { apiId: 'api-record-1' },
        expect.objectContaining({
          apiId: 'api-1'
        })
      )
    } finally {
      process.off('unhandledRejection', unhandledRejection)
    }
  })
})
