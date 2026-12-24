import { VmCreationStrategy } from '@/common/enum'

import { CreateInstancePayload, CreateInstanceService } from './create-instance'

jest.mock('uuid', () => ({ v4: jest.fn(() => 'generated-uuid') }))
jest.mock('@/base/action-service', () => ({ ActionService: class ActionService {} }))
jest.mock('@/api/zstack/base/action-advance', () => ({ ActionAdvance: class ActionAdvance {} }))
jest.mock('@/api/zstack/base/query-advance', () => ({ QueryAdvance: class QueryAdvance {} }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({ ZStackApiBase: class ZStackApiBase {} }))

const makePayload = (overrides: Partial<CreateInstancePayload> = {}): CreateInstancePayload =>
  Object.assign(new CreateInstancePayload(), {
    name: 'first-boot-test',
    count: 1,
    cdromList: [],
    tagUuids: [],
    vmNicConfig: [],
    l3NetworkUuids: [],
    cpuBindType: 'none',
    cpuBindListByVCpu: [],
    strategy: VmCreationStrategy.InstantStart,
    gpuType: 'qxl',
    consoleMode: 'spice',
    vdiMonitorNumber: 2,
    bootOrders: ['Network', 'Empty', 'CdRom', 'HardDisk'],
    ...overrides
  })

const setup = () => {
  const service = new CreateInstanceService()
  const createVm = jest.fn().mockResolvedValue({
    inventory: { uuid: 'vm-uuid', lastHostUuid: 'host-uuid' }
  })
  const startVm = jest.fn().mockResolvedValue({})
  const setMonitorNumber = jest.fn().mockResolvedValue({})
  const setBootOrder = jest.fn().mockResolvedValue({})
  const queryImage = jest.fn().mockResolvedValue({ inventories: [{ mediaType: 'ISO' }] })
  const attachUsb = jest.fn().mockResolvedValue({})
  Object.assign(service, {
    createVmInstanceAction: { call: createVm },
    startVmInstanceAction: { call: startVm },
    setVmMonitorNumberAction: { call: setMonitorNumber },
    setVmBootOrderService: { actionFn: setBootOrder },
    queryImageAction: { call: queryImage },
    attachUsbDeviceToVmAction: { call: attachUsb }
  })
  const create = (payload = makePayload()) => {
    const { vmParams, attachEipToVmParam, tagParamList, vmPayload } = service.buildVmParams(payload)
    return service.create(vmParams[0], attachEipToVmParam, tagParamList, vmPayload, {
      actionId: 'action-id',
      taskId: 'task-id'
    })
  }
  return {
    service,
    createVm,
    startVm,
    setMonitorNumber,
    setBootOrder,
    queryImage,
    attachUsb,
    create
  }
}

describe('CreateInstanceService first boot configuration', () => {
  it.each([VmCreationStrategy.InstantStart, undefined, null])(
    'configures a stopped VM before starting on the allocated host (strategy %s)',
    async strategy => {
      const { service, createVm, startVm, setMonitorNumber, setBootOrder } = setup()
      const payload = makePayload({ strategy })
      const { vmParams, attachEipToVmParam, tagParamList, vmPayload } =
        service.buildVmParams(payload)
      const info = { actionId: 'action-id', taskId: 'task-id' }

      await service.create(vmParams[0], attachEipToVmParam, tagParamList, vmPayload, info)

      expect(createVm).toHaveBeenCalledWith(
        { ...vmParams[0], strategy: VmCreationStrategy.CreateStopped },
        info
      )
      expect(vmParams[0]).toHaveProperty('strategy', strategy)
      expect(setMonitorNumber).toHaveBeenCalledWith({ uuid: 'vm-uuid', monitorNumber: 2 }, info)
      expect(setBootOrder).toHaveBeenCalledWith(
        { uuid: 'vm-uuid', bootOrder: ['Network', 'CdRom', 'HardDisk'], systemTags: [] },
        info.taskId,
        info.actionId
      )
      expect(startVm).toHaveBeenCalledWith({ uuid: 'vm-uuid', hostUuid: 'host-uuid' }, info)
      expect(payload.bootOrders).toEqual(['Network', 'Empty', 'CdRom', 'HardDisk'])
    }
  )

  it.each([VmCreationStrategy.CreateStopped, VmCreationStrategy.JustCreate])(
    'preserves %s without starting the VM',
    async strategy => {
      const { create, createVm, startVm, setMonitorNumber, setBootOrder } = setup()
      await create(makePayload({ strategy }))
      expect(createVm).toHaveBeenCalledWith(
        expect.objectContaining({ strategy }),
        expect.any(Object)
      )
      expect(setMonitorNumber).toHaveBeenCalledTimes(1)
      expect(setBootOrder).toHaveBeenCalledTimes(1)
      expect(startVm).not.toHaveBeenCalled()
    }
  )

  it.each(['monitor', 'boot'])(
    'waits for the %s configuration to finish before starting',
    async pending => {
      const { create, startVm, setMonitorNumber, setBootOrder } = setup()
      let finishConfiguration!: () => void
      const configuration = new Promise<void>(resolve => {
        finishConfiguration = resolve
      })
      let onConfiguring!: () => void
      const configuring = new Promise<void>(resolve => {
        onConfiguring = resolve
      })
      const configAction = pending === 'monitor' ? setMonitorNumber : setBootOrder
      configAction.mockImplementation(() => {
        onConfiguring()
        return configuration
      })

      const creating = create()
      await configuring
      expect(startVm).not.toHaveBeenCalled()
      finishConfiguration()
      await creating
      expect(startVm).toHaveBeenCalledTimes(1)
    }
  )

  it.each(['create', 'monitor', 'boot'] as const)(
    'does not start if %s fails and propagates the error',
    async step => {
      const { create, createVm, startVm, setMonitorNumber, setBootOrder } = setup()
      const actions = { create: createVm, monitor: setMonitorNumber, boot: setBootOrder }
      const failure = new Error(`${step} rejected`)
      actions[step].mockRejectedValue(failure)

      await expect(create()).rejects.toBe(failure)
      expect(startVm).not.toHaveBeenCalled()
    }
  )

  it('propagates a failed start', async () => {
    const { create, startVm } = setup()
    const failure = new Error('start rejected')
    startVm.mockRejectedValue(failure)
    await expect(create()).rejects.toBe(failure)
  })

  it('preserves the original creation strategy when neither optional setting is supplied', async () => {
    const { create, createVm, startVm, setMonitorNumber, setBootOrder } = setup()
    await create(makePayload({ vdiMonitorNumber: undefined, bootOrders: [] }))
    expect(setMonitorNumber).not.toHaveBeenCalled()
    expect(setBootOrder).not.toHaveBeenCalled()
    expect(createVm).toHaveBeenCalledWith(
      expect.objectContaining({ strategy: VmCreationStrategy.InstantStart }),
      expect.any(Object)
    )
    expect(startVm).not.toHaveBeenCalled()
  })

  it('does not split the initial boot for Empty-only boot orders', async () => {
    const { create, createVm, startVm } = setup()
    await create(makePayload({ vdiMonitorNumber: undefined, bootOrders: ['Empty'] }))
    expect(createVm).toHaveBeenCalledWith(
      expect.objectContaining({ strategy: VmCreationStrategy.InstantStart }),
      expect.any(Object)
    )
    expect(startVm).not.toHaveBeenCalled()
  })

  it.each([
    { imageUuid: 'root-image', mediaType: 'ISO', attachedIso: false, bootFromIso: true },
    {
      imageUuid: 'root-image',
      mediaType: 'RootVolumeTemplate',
      attachedIso: true,
      bootFromIso: false
    },
    { imageUuid: undefined, mediaType: undefined, attachedIso: true, bootFromIso: true },
    { imageUuid: undefined, mediaType: undefined, attachedIso: false, bootFromIso: false }
  ])('preserves implicit first boot with monitor settings: %j', async scenario => {
    const { create, createVm, setBootOrder, queryImage, startVm } = setup()
    createVm.mockResolvedValue({
      inventory: { uuid: 'vm-uuid', lastHostUuid: 'host-uuid', imageUuid: scenario.imageUuid }
    })
    queryImage.mockResolvedValue({ inventories: [{ mediaType: scenario.mediaType }] })
    await create(
      makePayload({
        bootOrders: [],
        cdromList: scenario.attachedIso ? [{ cdRom: 'cdrom', isoUuid: 'attached-iso' }] : []
      })
    )

    const expectedBootCalls = scenario.bootFromIso
      ? [
          [
            { uuid: 'vm-uuid', bootOrder: ['CdRom'], systemTags: ['bootOrderOnce::true'] },
            'task-id',
            'action-id'
          ]
        ]
      : []
    expect(setBootOrder.mock.calls).toEqual(expectedBootCalls)
    expect(queryImage).toHaveBeenCalledTimes(scenario.imageUuid ? 1 : 0)
    expect(startVm).toHaveBeenCalledTimes(1)
  })

  it('does not replace an explicit boot order with the ISO default', async () => {
    const { create, createVm, setBootOrder, queryImage } = setup()
    createVm.mockResolvedValue({
      inventory: { uuid: 'vm-uuid', lastHostUuid: 'host-uuid', imageUuid: 'iso-image' }
    })
    await create(makePayload({ bootOrders: ['HardDisk'] }))
    expect(setBootOrder).toHaveBeenCalledWith(
      { uuid: 'vm-uuid', bootOrder: ['HardDisk'], systemTags: [] },
      'task-id',
      'action-id'
    )
    expect(queryImage).not.toHaveBeenCalled()
  })

  it('does not start if the initial boot device cannot be determined', async () => {
    const { create, createVm, queryImage, startVm } = setup()
    createVm.mockResolvedValue({ inventory: { uuid: 'vm-uuid', imageUuid: 'missing-image' } })
    queryImage.mockResolvedValue({ inventories: [] })
    await expect(create(makePayload({ bootOrders: [] }))).rejects.toThrow(
      'Cannot determine the initial boot device'
    )
    expect(startVm).not.toHaveBeenCalled()
  })

  it('propagates image query failures without starting', async () => {
    const { create, createVm, queryImage, startVm } = setup()
    const failure = new Error('image query rejected')
    createVm.mockResolvedValue({ inventory: { uuid: 'vm-uuid', imageUuid: 'image' } })
    queryImage.mockRejectedValue(failure)
    await expect(create(makePayload({ bootOrders: [] }))).rejects.toBe(failure)
    expect(startVm).not.toHaveBeenCalled()
  })

  it('attaches USB after a successful start', async () => {
    const { create, startVm, attachUsb } = setup()
    await create(makePayload({ vmUSBConfig: [{ usbDeviceUuid: 'usb-uuid' }] }))
    expect(attachUsb).toHaveBeenCalledTimes(1)
    expect(startVm.mock.invocationCallOrder[0]).toBeLessThan(attachUsb.mock.invocationCallOrder[0])
  })

  it('does not attach USB after a failed start', async () => {
    const { create, startVm, attachUsb } = setup()
    const failure = new Error('start rejected')
    startVm.mockRejectedValue(failure)
    await expect(
      create(makePayload({ vmUSBConfig: [{ usbDeviceUuid: 'usb-uuid' }] }))
    ).rejects.toBe(failure)
    expect(attachUsb).not.toHaveBeenCalled()
  })

  it('uses each VM UUID and allocated host when creating multiple VMs', async () => {
    const { service, createVm, startVm } = setup()
    const { vmParams, attachEipToVmParam, tagParamList, vmPayload } = service.buildVmParams(
      makePayload({ count: 2 })
    )
    createVm
      .mockResolvedValueOnce({ inventory: { uuid: 'vm-1', lastHostUuid: 'host-1' } })
      .mockResolvedValueOnce({ inventory: { uuid: 'vm-2', lastHostUuid: 'host-2' } })

    await Promise.all(
      vmParams.map((param, index) =>
        service.create(param, attachEipToVmParam, tagParamList, vmPayload, {
          actionId: 'action-id',
          taskId: `task-${index + 1}`
        })
      )
    )

    expect(startVm).toHaveBeenCalledTimes(2)
    expect(startVm).toHaveBeenCalledWith(
      { uuid: 'vm-1', hostUuid: 'host-1' },
      { actionId: 'action-id', taskId: 'task-1' }
    )
    expect(startVm).toHaveBeenCalledWith(
      { uuid: 'vm-2', hostUuid: 'host-2' },
      { actionId: 'action-id', taskId: 'task-2' }
    )
  })
})
