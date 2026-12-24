jest.mock('@/common/trans/zs-http-service/zs-http-service.service', () => ({
  ZsHttpService: class ZsHttpService {}
}))

jest.mock('@/api/zstack/base/action-advance', () => ({
  ActionAdvance: class ActionAdvance {}
}))

import { CheckPlatformServiceHealthAction } from '@/api/zstack/CheckPlatformServiceHealthAction'

describe('CheckPlatformServiceHealthAction', () => {
  it('waits for an asynchronous PUT result and keeps action recording enabled by default', async () => {
    const inventory = {
      uuid: 'instance-zcenter',
      serviceType: 'ZCenter',
      state: 'Deployed',
      healthStatus: 'Healthy'
    }
    const apiId = 'health-api-id'
    const httpResponse = {
      status: 202,
      data: {
        apiTimeout: 30000,
        location: '/api-jobs/health-api-id'
      }
    }
    const httpRequestPromise = Promise.resolve(httpResponse)
    const zsHttpService = {
      put: jest.fn().mockReturnValue(httpRequestPromise)
    }
    const api = new CheckPlatformServiceHealthAction()
    const preAction = jest.fn().mockResolvedValue({
      actionId: 'action-health',
      sessionId: 'session-id',
      apiId,
      apiRecord: { uuid: apiId }
    })
    const postAction = jest.fn().mockResolvedValue({ inventory })
    Object.assign(api, { zsHttpService, preAction, postAction })
    const params = {
      uuid: 'instance-zcenter',
      systemTags: ['tag-1']
    }

    const info = { actionId: 'action-health', taskId: 'task-health' }

    await expect(api.call(params, info)).resolves.toEqual({ inventory })
    expect(preAction).toHaveBeenCalledWith(
      info,
      true,
      CheckPlatformServiceHealthAction.name,
      params
    )
    expect(zsHttpService.put).toHaveBeenCalledTimes(1)
    expect(zsHttpService.put).toHaveBeenCalledWith(
      '/platform-services/instances/instance-zcenter/actions',
      {
        checkPlatformServiceHealth: params,
        systemTags: ['tag-1']
      },
      {
        apiId,
        actionId: 'action-health',
        sessionId: 'session-id',
        taskId: 'task-health'
      }
    )
    expect(postAction).toHaveBeenCalledWith(
      {
        apiId,
        actionId: 'action-health',
        sessionId: 'session-id',
        taskId: 'task-health'
      },
      httpRequestPromise,
      true,
      { uuid: apiId }
    )
  })
})
