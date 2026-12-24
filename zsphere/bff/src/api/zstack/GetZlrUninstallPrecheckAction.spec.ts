jest.mock('./base/query-advance', () => ({
  QueryAdvance: class {
    zsHttpService!: { get: jest.Mock }

    async preAction() {
      return { actionId: undefined, sessionId: undefined, apiId: 'api-1', apiRecord: undefined }
    }

    async postAction<T>(_info: unknown, request: Promise<{ data: T }>): Promise<T> {
      return (await request).data
    }
  }
}))

import { GetZlrUninstallPrecheckAction } from './GetZlrUninstallPrecheckAction'

describe('GetZlrUninstallPrecheckAction', () => {
  it('uses the documented GET endpoint and returns the replication task status', async () => {
    const action = new GetZlrUninstallPrecheckAction()
    const get = jest.fn().mockResolvedValue({
      data: { canShutdown: false, hasReplicationTasks: true, replicationTaskCount: 3 }
    })
    Object.assign(action, { zsHttpService: { get } })

    await expect(action.call({ uuid: 'instance-1' })).resolves.toEqual({
      canShutdown: false,
      hasReplicationTasks: true,
      replicationTaskCount: 3
    })
    expect(get).toHaveBeenCalledWith(
      '/platform-services/instances/instance-1/zlr-uninstall-precheck',
      expect.objectContaining({ apiId: 'api-1' })
    )
  })

  it('propagates request failures and encodes the instance UUID', async () => {
    const action = new GetZlrUninstallPrecheckAction()
    const error = new Error('backend unavailable')
    const get = jest.fn().mockRejectedValue(error)
    Object.assign(action, { zsHttpService: { get } })

    await expect(action.call({ uuid: 'instance/1' })).rejects.toBe(error)
    expect(get).toHaveBeenCalledWith(
      '/platform-services/instances/instance%2F1/zlr-uninstall-precheck',
      expect.any(Object)
    )
  })
})
