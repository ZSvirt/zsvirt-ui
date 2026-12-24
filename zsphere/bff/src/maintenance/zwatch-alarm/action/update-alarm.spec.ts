import { UpdateAlarmPayload, UpdateAlarmService } from './update-alarm'

jest.mock('@/base/action-service', () => ({ ActionService: class ActionService {} }))
jest.mock('@/api/zstack/base/zql-query', () => ({ ZQLService: class ZQLService {} }))
jest.mock('@/api/zstack/UpdateAlarmAction', () => ({
  UpdateAlarmAction: class UpdateAlarmAction {}
}))
jest.mock('@/api/zstack/UpdateAlarmLabelAction', () => ({
  UpdateAlarmLabelAction: class UpdateAlarmLabelAction {}
}))
jest.mock('@/api/zstack/UpdateSystemTagAction', () => ({
  UpdateSystemTagAction: class UpdateSystemTagAction {}
}))
jest.mock('@/api/zstack/RemoveActionFromAlarmAction', () => ({
  RemoveActionFromAlarmAction: class RemoveActionFromAlarmAction {}
}))
jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: { stringify: jest.fn() },
  ZOp: { like: 'like' }
}))

describe('UpdateAlarmService label completion', () => {
  const payload: UpdateAlarmPayload = {
    uuid: 'alarm-id',
    actions: [],
    enableRecovery: false,
    emergencyLevel: 'Normal',
    labels: [{ uuid: 'label-id', key: 'DiskName', operator: 'Equal', value: 'dm-0' }]
  }

  function createService(updateLabel: jest.Mock) {
    const service = new UpdateAlarmService()
    let execute: ((params: UpdateAlarmPayload, taskId: string) => Promise<unknown>) | undefined
    Object.defineProperty(service, 'actionHelper', {
      value: (_input: unknown, _type: string, action: typeof execute) => {
        execute = action
      }
    })
    Object.assign(service, {
      updateAlarmAction: {
        call: jest.fn().mockResolvedValue({ inventory: { uuid: payload.uuid } })
      },
      updateAlarmLabelAction: { call: updateLabel }
    })
    service.updateAlarm({
      payload: [payload],
      action: { actionId: 'action-id', name: 'update alarm', total: 1 }
    })
    if (!execute) {
      throw new Error('Missing alarm update action')
    }
    return () => execute!(payload, 'task-id')
  }

  it('waits for device labels before reporting completion', async () => {
    let finish: (value: unknown) => void = () => undefined
    const labelPromise = new Promise(resolve => {
      finish = resolve
    })
    let signalStarted: () => void = () => undefined
    const started = new Promise<void>(resolve => {
      signalStarted = resolve
    })
    const updateLabel = jest.fn().mockImplementation(() => {
      signalStarted()
      return labelPromise
    })
    const run = createService(updateLabel)
    let completed = false
    const result = run().then(value => {
      completed = true
      return value
    })
    await started
    expect(updateLabel).toHaveBeenCalledWith(payload.labels![0], {
      actionId: 'action-id',
      taskId: 'task-id'
    })
    expect(completed).toBe(false)
    finish({ inventory: { uuid: 'label-id' } })
    await expect(result).resolves.toMatchObject({ id: 'alarm-id' })
  })

  it('propagates a device label update failure', async () => {
    const failure = new Error('device label update rejected')
    const run = createService(jest.fn().mockRejectedValue(failure))
    await expect(run()).rejects.toBe(failure)
  })
})
