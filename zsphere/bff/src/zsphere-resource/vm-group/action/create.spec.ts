import type { IActionHelperCallback } from '@/base/action-service'
import type { AbstractActionInput } from '@/common/model/action.model'
import { ActionTaskState } from '@/common/model/action.model'

import { CreateVmGroupService } from './create'

class TrackedCreateVmGroupService extends CreateVmGroupService {
  completion?: Promise<void>

  protected actionHelper(
    input: AbstractActionInput,
    resourceType: string,
    callback: IActionHelperCallback
  ) {
    this.completion = super.actionHelper(input, resourceType, callback)
    return this.completion
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function setup(vmUuids: string[]) {
  const requests = vmUuids.map(() => deferred<unknown>())
  const started = deferred<void>()
  const recordActionService = {
    recordActionStart: jest.fn().mockResolvedValue(undefined),
    recordTaskStart: jest.fn().mockResolvedValue(undefined),
    recordTaskSuccess: jest.fn().mockResolvedValue(undefined),
    recordTaskFailed: jest.fn().mockResolvedValue(undefined),
    recordActionSuccess: jest.fn().mockResolvedValue(undefined),
    recordActionFailed: jest.fn().mockResolvedValue(undefined),
    recordActionException: jest.fn().mockResolvedValue(undefined)
  }
  let requestIndex = 0
  const addVm = jest.fn(() => {
    const request = requests[requestIndex++]
    if (requestIndex === requests.length) started.resolve()
    return request.promise
  })
  const response = jest.fn()
  const service = new TrackedCreateVmGroupService()
  Object.assign(service, {
    createVmSchedulingRuleGroupAction: {
      call: jest.fn().mockResolvedValue({ inventory: { uuid: 'group-1' } })
    },
    addVmToVmSchedulingRuleGroupAction: { call: addVm },
    recordActionService,
    pubSubService: { response },
    _zsAction: { findOne: jest.fn().mockResolvedValue(null) },
    logger: { error: jest.fn() }
  })
  service.createVmGroup({
    action: { actionId: 'action-1', total: 1 },
    payload: { name: 'group', zoneUuid: 'zone-1', vmUuids }
  })
  return { service, requests, started: started.promise, addVm, response, recordActionService }
}

describe('CreateVmGroupService association task lifecycle', () => {
  it('keeps the task running until every selected VM is associated', async () => {
    const { service, requests, started, addVm, response, recordActionService } = setup([
      'vm-1',
      'vm-2'
    ])
    await started
    await new Promise<void>(resolve => setImmediate(resolve))
    expect(recordActionService.recordTaskSuccess).not.toHaveBeenCalled()
    expect(response).not.toHaveBeenCalled()

    requests[0].resolve({})
    await new Promise<void>(resolve => setImmediate(resolve))
    expect(recordActionService.recordTaskSuccess).not.toHaveBeenCalled()
    expect(response).not.toHaveBeenCalled()

    requests[1].resolve({})
    await service.completion
    expect(addVm).toHaveBeenNthCalledWith(
      1,
      { vmUuid: 'vm-1', vmGroupUuid: 'group-1' },
      { actionId: 'action-1', taskId: expect.any(String) }
    )
    expect(addVm).toHaveBeenNthCalledWith(
      2,
      { vmUuid: 'vm-2', vmGroupUuid: 'group-1' },
      { actionId: 'action-1', taskId: expect.any(String) }
    )
    expect(recordActionService.recordTaskSuccess).toHaveBeenCalledTimes(1)
    expect(recordActionService.recordActionSuccess).toHaveBeenCalledWith('action-1')
    expect(recordActionService.recordTaskFailed).not.toHaveBeenCalled()
    expect(response).toHaveBeenCalledWith(
      expect.objectContaining({ state: ActionTaskState.success, id: 'group-1' })
    )
  })

  it('records an association rejection as a failed task and action', async () => {
    const { service, requests, started, response, recordActionService } = setup(['vm-1'])
    await started
    const error = new Error('association failed')
    error.name = 'apiError'
    requests[0].reject(error)
    await service.completion

    expect(recordActionService.recordTaskSuccess).not.toHaveBeenCalled()
    expect(recordActionService.recordActionSuccess).not.toHaveBeenCalled()
    expect(recordActionService.recordTaskFailed).toHaveBeenCalledTimes(1)
    expect(recordActionService.recordActionFailed).toHaveBeenCalledWith('action-1')
    expect(response).toHaveBeenCalledWith(
      expect.objectContaining({ state: ActionTaskState.fail, actionId: 'action-1' })
    )
  })

  it('completes an empty group without association requests', async () => {
    const { service, addVm, recordActionService } = setup([])
    await service.completion
    expect(addVm).not.toHaveBeenCalled()
    expect(recordActionService.recordTaskSuccess).toHaveBeenCalledTimes(1)
  })
})
