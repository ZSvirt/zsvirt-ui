import { ZsvShareResourceService } from './zsv-share-resource'

jest.mock('@/base/action-service', () => ({ ActionService: class ActionService {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class ZQLService {} }))
jest.mock('@/api/zstack/RevokeResourceSharingAction', () => ({
  RevokeResourceSharingAction: class RevokeResourceSharingAction {}
}))
jest.mock('@/api/zstack/RevokeResourceSharingToGroupAction', () => ({
  RevokeResourceSharingToGroupAction: class RevokeResourceSharingToGroupAction {}
}))
jest.mock('@/api/zstack/ShareResourceAction', () => ({
  ShareResourceAction: class ShareResourceAction {}
}))
jest.mock('@/api/zstack/ShareResourceToGroupAction', () => ({
  ShareResourceToGroupAction: class ShareResourceToGroupAction {}
}))
jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: { stringify: jest.fn() },
  ZOp: { in: 'in', query: 'query', ne: 'ne' }
}))

describe('ZsvShareResourceService', () => {
  it('completes a user group share when accountUuids is omitted', async () => {
    const service = new ZsvShareResourceService()
    const shareToGroup = jest.fn().mockResolvedValue({})
    const shareToAccount = jest.fn()
    let execute: ((payload: unknown, taskId: string) => Promise<unknown>) | undefined

    Object.defineProperty(service, 'actionHelper', {
      value: (_input: unknown, _type: string, action: typeof execute) => {
        execute = action
      }
    })
    Object.assign(service, {
      zqlService: { call: jest.fn().mockResolvedValue({ results: [] }) },
      shareResourceToGroupAction: { call: shareToGroup },
      shareResourceAction: { call: shareToAccount }
    })

    const payload = {
      resourceUuids: [['resource-id']],
      userGroupUuids: ['group-id']
    }
    service.zsvShareResource({
      payload,
      action: { actionId: 'action-id' }
    } as Parameters<ZsvShareResourceService['zsvShareResource']>[0])

    expect(execute).toBeDefined()
    await expect(execute!(payload, 'task-id')).resolves.toEqual({ id: 'action-id' })
    expect(shareToGroup).toHaveBeenCalledWith(
      { resourceUuids: ['resource-id'], groupUuid: 'group-id' },
      { actionId: 'action-id', taskId: 'task-id' }
    )
    expect(shareToAccount).not.toHaveBeenCalled()
  })
})
