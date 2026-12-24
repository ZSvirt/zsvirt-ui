jest.mock('./base/query-advance', () => ({
  QueryAdvance: class {
    zsHttpService!: {
      get: (url: string, info: Record<string, unknown>) => Promise<{ data: unknown }>
    }

    async preAction(info: Record<string, unknown>) {
      return {
        actionId: info.actionId,
        sessionId: info.sessionId,
        apiId: info.apiId ?? 'api-1',
        apiRecord: undefined
      }
    }

    genParamStringForGet(params: Record<string, unknown>, arrangedParams: string[]) {
      const entries = Object.entries(params).filter(([key]) => !arrangedParams.includes(key))
      return entries.length === 0
        ? ''
        : `?${entries
            .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
            .join('&')}`
    }

    async postAction<T>(
      _info: Record<string, unknown>,
      httpRequestPromise: Promise<{ data: T }>
    ): Promise<T> {
      return (await httpRequestPromise).data
    }
  }
}))

import { GetVolumeSnapshotGroupTreeAction } from './GetVolumeSnapshotGroupTreeAction'

describe('GetVolumeSnapshotGroupTreeAction', () => {
  it('uses the group-tree GET endpoint and vmInstanceUuid query parameter', async () => {
    const action = new GetVolumeSnapshotGroupTreeAction()
    const get = jest.fn().mockResolvedValue({
      status: 200,
      data: { inventories: [] }
    })
    const set = jest.fn()
    const remove = jest.fn()

    Object.assign(action, {
      zsHttpService: { get },
      webhookCallbackService: { set, remove }
    })

    await action.call({ vmInstanceUuid: 'vm-1' }, { actionId: 'action-1' }, false)

    expect(get).toHaveBeenCalledTimes(1)
    expect(get).toHaveBeenCalledWith(
      '/volume-snapshots/group/trees?vmInstanceUuid=vm-1',
      expect.objectContaining({ actionId: 'action-1' })
    )
  })

  it('propagates backend request failures', async () => {
    const action = new GetVolumeSnapshotGroupTreeAction()
    const backendError = new Error('backend unavailable')
    const get = jest.fn().mockRejectedValue(backendError)

    Object.assign(action, {
      zsHttpService: { get },
      webhookCallbackService: { set: jest.fn(), remove: jest.fn() }
    })

    await expect(action.call({ vmInstanceUuid: 'vm-1' }, {}, false)).rejects.toBe(backendError)
  })
})
