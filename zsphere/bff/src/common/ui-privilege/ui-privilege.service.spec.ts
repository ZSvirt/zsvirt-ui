import * as fs from 'node:fs'
import { resolve } from 'node:path'

import type * as CacheModule from '@/common/cache'
import type * as ConstantModule from '@/common/const'
import type * as IdentityModule from '@/identity/model/login.model'
import type * as PrivilegeModule from './ui-privilege.service'

jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => undefined
}))


jest.mock('@/api/zstack/GetRolePolicyActionsAction', () => ({
  GetRolePolicyActionsAction: class GetRolePolicyActionsAction {}
}))

jest.mock('@/api/zstack/base/zql-query', () => ({
  ZQLService: class ZQLService {}
}))

jest.mock('@/model/zs-role-privilege.model', () => ({
  ZsRolePrivilege: class ZsRolePrivilege {}
}))

jest.mock('@/model/zs-session.model', () => ({
  ZsSession: class ZsSession {}
}))

const createService = () => {
  const { UIPrivilegeService } =
    require('./ui-privilege.service') as typeof PrivilegeModule
  return new UIPrivilegeService()
}

describe('UIPrivilegeService role permissions', () => {
  const { default: Constant } = require('@/common/const') as typeof ConstantModule
  const { Identity } =
    require('@/identity/model/login.model') as typeof IdentityModule
  const telemetryList = 'virtualization.telemetry||view||list'
  const telemetryDetail = 'virtualization.telemetry||view||detail'
  const telemetryEdit = 'telemetry||action||edit'
  const languagePackList = 'virtualization.language.pack||view||list'
  const sessionId = 'telemetry-role-test'

  const createRoleService = (
    roleUuid: string,
    identity = Identity.NormalAccount,
    accountId = 'test-account',
    customPrivileges: Array<{
      privilege: Record<string, { viewKey: string; views: string[]; actions: string[] }>
    }> = []
  ) => {
    const service = createService()
    const { CacheService } = require('@/common/cache') as typeof CacheModule
    const cacheService = new CacheService()
    jest.spyOn(cacheService, 'getCacheKey').mockResolvedValue(sessionId)
    jest.spyOn(cacheService, 'get').mockResolvedValue(undefined)
    jest.spyOn(cacheService, 'set').mockResolvedValue(undefined)
    Object.assign(service, {
      cacheService,
      zsSession: {
        findOne: jest.fn().mockResolvedValue({ sessionId, type: 'Account', identity, accountId })
      },
      zsRolePrivilege: { findAll: jest.fn().mockResolvedValue(customPrivileges) },
      getRolePolicyActions: {
        call: jest.fn().mockResolvedValue({
          roles: [{ uuid: roleUuid, type: 'Predefined', name: 'VirtualMachineUser' }]
        })
      }
    })
    jest.spyOn(service, 'getOemAuth').mockResolvedValue(undefined)
    return service
  }

  afterEach(() => jest.restoreAllMocks())

  it('denies telemetry to virtual machine users while retaining VM access', async () => {
    const service = createRoleService(
      Constant.zsvRoleMap.PREDEFINEDLEGACYUUID,
      Identity.NormalAccount
    )
    for (const key of [telemetryList, telemetryDetail, telemetryEdit]) {
      await expect(service.checkPrivilege(sessionId, key)).rejects.toThrow('No permission')
    }
    await expect(
      service.checkPrivilege(sessionId, 'virtualization.vm||view||list')
    ).resolves.toBe(true)
  })

  it('does not reintroduce telemetry when merging unrelated custom UI privileges', async () => {
    const service = createRoleService(
      Constant.zsvRoleMap.PREDEFINEDLEGACYUUID,
      Identity.NormalAccount,
      'test-account',
      [{ privilege: { vm: { viewKey: 'virtualization.vm', views: ['list'], actions: [] } } }]
    )

    const { uiPrivileges } = await service.getUiPrivileges(sessionId)
    expect(uiPrivileges.map(([key]) => key)).not.toContain(telemetryList)
    await expect(service.checkPrivilege(sessionId, telemetryEdit)).rejects.toThrow('No permission')
    await expect(service.checkPrivilege(sessionId, 'virtualization.vm||view||list')).resolves.toBe(
      true
    )
  })

  it.each([
    Constant.zsvRoleMap.PREDEFINEDSODSYSTEMADMINUUID,
    Constant.zsvRoleMap.PREDEFINEDSODSECURITYADMINUUID,
    Constant.zsvRoleMap.PREDEFINEDSODAUDITORUUID
  ])('preserves telemetry access for administrator role %s', async roleUuid => {
    const service = createRoleService(roleUuid, Identity.Admin)
    for (const key of [telemetryList, telemetryDetail, telemetryEdit]) {
      await expect(service.checkPrivilege(sessionId, key)).resolves.toBe(true)
    }
  })

  it('preserves telemetry access for the built-in admin', async () => {
    const service = createRoleService(
      '',
      Identity.Admin,
      Constant.zsvRoleMap.ADMIN_UUID
    )
    for (const key of [telemetryList, telemetryDetail, telemetryEdit]) {
      await expect(service.checkPrivilege(sessionId, key)).resolves.toBe(true)
    }
  })

  it('allows the built-in administrator to open language pack settings', async () => {
    const service = createRoleService('', Identity.Admin, Constant.zsvRoleMap.ADMIN_UUID)
    await expect(service.checkPrivilege(sessionId, languagePackList)).resolves.toBe(true)
  })

  it.each(['', Constant.zsvRoleMap.PREDEFINEDSODSYSTEMADMINUUID])(
    'denies language pack settings to a delegated administrator with role %s',
    async roleUuid => {
      const service = createRoleService(roleUuid, Identity.Admin)
      await expect(service.checkPrivilege(sessionId, languagePackList)).rejects.toThrow('No permission')
    }
  )

  it('keeps language pack settings inaccessible through a custom role', async () => {
    const service = createRoleService('custom-role', Identity.NormalAccount, 'custom-account', [
      {
        privilege: {
          languagePack: { viewKey: 'virtualization.language.pack', views: ['list'], actions: [] }
        }
      }
    ])
    await expect(service.checkPrivilege(sessionId, languagePackList)).rejects.toThrow('No permission')
  })

  it('keeps the resource viewer read-only', async () => {
    const service = createRoleService(
      Constant.zsvRoleMap.PREDEFINEDRESOURCEVIEWERUUID,
      Identity.Admin
    )
    await expect(service.checkPrivilege(sessionId, telemetryList)).resolves.toBe(true)
    await expect(service.checkPrivilege(sessionId, telemetryDetail)).resolves.toBe(true)
    await expect(service.checkPrivilege(sessionId, telemetryEdit)).rejects.toThrow('No permission')
  })
})

describe('UIPrivilegeService OEM auth', () => {
  const authPath = resolve(__dirname, '../../auth/oem/oem.json')
  const start = 'vm||action||start'
  const stop = 'vm||action||stop'
  const extra = 'vm||action||destroy'
  let files: Map<string, string>

  beforeEach(() => {
    files = new Map([[authPath, JSON.stringify({ [start]: 'hidden' })]])
    const originalRead = fs.readFileSync
    const originalExists = fs.existsSync
    jest.spyOn(fs, 'existsSync').mockImplementation(path =>
      String(path) === authPath ? files.has(authPath) : originalExists(path)
    )
    jest.spyOn(fs, 'readFileSync').mockImplementation((path, options) => {
      if (String(path) === authPath) {
        if (!files.has(authPath)) {
          throw Object.assign(new Error('OEM fixture file missing'), { code: 'ENOENT' })
        }
        return files.get(authPath)!
      }
      return originalRead(path, options)
    })
  })

  afterEach(() => jest.restoreAllMocks())

  const createPrivilegeService = () => {
    const service = createService()
    const { CacheService } = require('@/common/cache') as typeof CacheModule
    const cacheService = new CacheService()
    jest.spyOn(cacheService, 'getCacheKey').mockResolvedValue('oem-test')
    jest.spyOn(cacheService, 'get').mockResolvedValue(undefined)
    jest.spyOn(cacheService, 'set').mockResolvedValue(undefined)
    Object.assign(service, {
      cacheService,
      zsSession: { findOne: jest.fn().mockResolvedValue({ sessionId: 'oem-test' }) }
    })
    jest.spyOn(service, 'getUserAuth').mockResolvedValue({ [start]: 'hidden', [stop]: 'hidden' })
    return service
  }

  it('intersects OEM and role permissions without restoring a commercial license gate', async () => {
    files.set(authPath, JSON.stringify({ [start]: 'hidden', [extra]: 'hidden' }))
    const service = createPrivilegeService()
    await expect(service.checkPrivilege('oem-test', start)).resolves.toBe(true)
    await expect(service.checkPrivilege('oem-test', stop)).rejects.toThrow('No permission')
    await expect(service.checkPrivilege('oem-test', extra)).rejects.toThrow('No permission')
    await expect(service.checkPrivilege('', start)).rejects.toThrow('Session not found')
  })

  it('does not impose an OEM filter when the optional target authorization file is absent', async () => {
    files.delete(authPath)
    await expect(createPrivilegeService().checkPrivilege('oem-test', stop)).resolves.toBe(true)
  })

  it('preserves an explicit empty object as no additional OEM restriction', async () => {
    files.set(authPath, '{}')
    await expect(createPrivilegeService().checkPrivilege('oem-test', stop)).resolves.toBe(true)
  })

  it.each([
    '{broken',
    'null',
    '[]',
    '{"bad-key":"hidden"}',
    '{"vm||action||start":"invalid"}',
    '{"vm||action||start":null}',
    '{"vm||constructor||start":"hidden"}',
    '{"vm||action||start":"constructor"}'
  ])('rejects invalid authorization without skipping the OEM filter: %s', async content => {
    files.set(authPath, content)
    await expect(createPrivilegeService().getUiPrivileges('oem-test')).rejects.toThrow(
      'Failed to load OEM authorization'
    )
  })
})
