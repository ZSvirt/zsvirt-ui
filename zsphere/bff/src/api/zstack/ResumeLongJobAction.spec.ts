import { ResumeLongJobAction } from './ResumeLongJobAction'
import { WebhookCallbackService } from './base/webhook-callback.service'

const flushPromises = () => new Promise(resolve => setImmediate(resolve))

describe('ResumeLongJobAction', () => {
  afterEach(() => {
    const globalAny: any = global
    globalAny.webhookCallbackServiceCallList = []
  })

  it('does not emit unhandled rejection when webhook fails before initial put resolves', async () => {
    const action = new ResumeLongJobAction() as any
    const webhookCallbackService = new WebhookCallbackService()
    let resolvePut: (value: unknown) => void
    const putPromise = new Promise(resolve => {
      resolvePut = resolve
    })
    const unhandledRejection = jest.fn()

    action.context = {
      req: {
        headers: {
          'x-session-id': 'session-1'
        }
      }
    }
    action.webhookCallbackService = webhookCallbackService
    action.zsHttpService = {
      put: jest.fn(() => putPromise)
    }
    action.recordStart = jest.fn().mockResolvedValue({ apiId: 'api-record-1' })
    action.recordFailed = jest.fn().mockResolvedValue(undefined)
    action.recordSuccess = jest.fn().mockResolvedValue(undefined)

    process.on('unhandledRejection', unhandledRejection)

    try {
      const promise = action.call(
        { uuid: 'long-job-1' },
        {
          actionId: 'action-1',
          apiId: 'api-1',
          taskId: 'action-1'
        }
      )

      await flushPromises()
      webhookCallbackService.fail('api-1', {
        code: 'SYS.1007',
        description: 'can only resume longjob that is Suspended'
      })
      await flushPromises()
      resolvePut!({
        status: 202,
        data: {
          apiTimeout: 30000
        }
      })

      await expect(promise).rejects.toMatchObject({
        code: 'SYS.1007',
        name: 'apiError'
      })
      await flushPromises()

      expect(unhandledRejection).not.toHaveBeenCalled()
      expect(action.recordFailed).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'SYS.1007',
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
