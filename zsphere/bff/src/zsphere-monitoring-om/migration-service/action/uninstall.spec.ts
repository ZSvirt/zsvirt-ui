jest.mock('@/base/action-service', () => ({
  ActionService: class ActionService {
    actionHelper = jest.fn()
  }
}))
jest.mock('@/common/nginx', () => ({ NginxService: class NginxService {} }))
jest.mock('@/api/zstack/CleanSoftwarePackageAction', () => ({
  CleanSoftwarePackageAction: class CleanSoftwarePackageAction {}
}))
jest.mock('@/api/zstack/UninstallSoftwarePackageAction', () => ({
  UninstallSoftwarePackageAction: class UninstallSoftwarePackageAction {}
}))

import { UninstallMigrationServiceService, UNINSTALL_PACKAGE_MISMATCH_MESSAGE } from './uninstall'

interface ActionHarness {
  actionHelper: jest.Mock
}

function callbackOf(service: ActionHarness) {
  return service.actionHelper.mock.calls[0][2] as (
    payload: { uuid: string },
    taskId: string
  ) => Promise<{ id: string }>
}

describe('UninstallMigrationServiceService', () => {
  const input = {
    payload: { uuid: 'package-1' },
    action: { actionId: 'action-1', name: '卸载迁移服务', total: 1 }
  }

  const createService = () => {
    const dependencies = {
      uninstallSoftwarePackageAction: { call: jest.fn().mockResolvedValue({}) },
      cleanSoftwarePackageAction: { call: jest.fn().mockResolvedValue({}) },
      nginxService: { cleanupProxy: jest.fn().mockResolvedValue(true) }
    }
    const service = Object.assign(
      new UninstallMigrationServiceService(),
      dependencies
    ) as UninstallMigrationServiceService & ActionHarness
    return { service, ...dependencies }
  }

  it('returns actionId immediately and runs uninstall, proxy cleanup, then clean in one task', async () => {
    const { service, uninstallSoftwarePackageAction, nginxService, cleanSoftwarePackageAction } =
      createService()

    expect(service.uninstallMigrationService(input)).toEqual({ actionId: 'action-1' })
    expect(service.actionHelper).toHaveBeenCalledTimes(1)

    await expect(callbackOf(service)(input.payload, 'task-1')).resolves.toEqual({ id: 'package-1' })

    expect(uninstallSoftwarePackageAction.call).toHaveBeenCalledWith(
      { uuid: 'package-1' },
      { actionId: 'action-1', taskId: 'task-1' }
    )
    expect(nginxService.cleanupProxy).toHaveBeenCalledWith('zmigrate')
    expect(cleanSoftwarePackageAction.call).toHaveBeenCalledWith(
      { uuid: 'package-1' },
      { actionId: 'action-1', taskId: 'task-1' }
    )
    expect(uninstallSoftwarePackageAction.call.mock.invocationCallOrder[0]).toBeLessThan(
      nginxService.cleanupProxy.mock.invocationCallOrder[0]
    )
    expect(nginxService.cleanupProxy.mock.invocationCallOrder[0]).toBeLessThan(
      cleanSoftwarePackageAction.call.mock.invocationCallOrder[0]
    )
  })

  it('does not clean the proxy or package when package uninstall fails', async () => {
    const { service, uninstallSoftwarePackageAction, nginxService, cleanSoftwarePackageAction } =
      createService()
    uninstallSoftwarePackageAction.call.mockRejectedValueOnce(new Error('uninstall failed'))

    service.uninstallMigrationService(input)
    await expect(callbackOf(service)(input.payload, 'task-1')).rejects.toThrow('uninstall failed')

    expect(nginxService.cleanupProxy).not.toHaveBeenCalled()
    expect(cleanSoftwarePackageAction.call).not.toHaveBeenCalled()
  })

  it('does not clean the package when proxy cleanup fails', async () => {
    const { service, nginxService, cleanSoftwarePackageAction } = createService()
    nginxService.cleanupProxy.mockRejectedValueOnce(new Error('nginx cleanup failed'))

    service.uninstallMigrationService(input)
    await expect(callbackOf(service)(input.payload, 'task-1')).rejects.toThrow(
      'nginx cleanup failed'
    )

    expect(cleanSoftwarePackageAction.call).not.toHaveBeenCalled()
  })

  it('propagates package clean failures to the Action task', async () => {
    const { service, cleanSoftwarePackageAction } = createService()
    cleanSoftwarePackageAction.call.mockRejectedValueOnce(new Error('clean failed'))

    service.uninstallMigrationService(input)
    await expect(callbackOf(service)(input.payload, 'task-1')).rejects.toThrow('clean failed')
  })

  it('rejects an empty package UUID before calling any backend step', async () => {
    const { service, uninstallSoftwarePackageAction, nginxService, cleanSoftwarePackageAction } =
      createService()

    service.uninstallMigrationService({ ...input, payload: { uuid: ' ' } })
    await expect(callbackOf(service)({ uuid: ' ' }, 'task-1')).rejects.toThrow(
      UNINSTALL_PACKAGE_MISMATCH_MESSAGE
    )

    expect(uninstallSoftwarePackageAction.call).not.toHaveBeenCalled()
    expect(nginxService.cleanupProxy).not.toHaveBeenCalled()
    expect(cleanSoftwarePackageAction.call).not.toHaveBeenCalled()
  })
})
