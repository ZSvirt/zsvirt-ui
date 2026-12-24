import type { SessionInventory } from '@/api/zstack/types'
import { Identity } from '@/identity/model/login.model'

import { LoginByAccountService } from './login-by-account.service'

jest.mock('@nestjs/sequelize', () => ({ InjectModel: () => () => {} }))
jest.mock('@/model/zs-session.model', () => ({ ZsSession: class {} }))
jest.mock('@/api/zstack/base/query-base', () => ({ Op: { eq: 'eq' } }))
jest.mock('@/api/zstack/LogInByAccountAction', () => ({ LogInByAccountAction: class {} }))
jest.mock('@/api/zstack/QueryAccountAction', () => ({ QueryAccountAction: class {} }))
jest.mock('@/api/zstack/QueryCCSCertificateAction', () => ({ QueryCCSCertificateAction: class {} }))
jest.mock('@/common/trans/zs-http-service/zs-http-service.service', () => ({
  ZsHttpService: class {}
}))
jest.mock('@/zstack-cloud-code/crypto-compliance/data-protection/data-protection.service', () => ({
  DataProtectionService: class {}
}))

const sessionId = '11111111111111111111111111111111'
const accountUuid = '22222222222222222222222222222222'
const input = { accountName: 'normal-account', password: 'test-password-hash' }

function createService() {
  const service = new LoginByAccountService()
  const mocks = {
    LoginByAccount: {
      call: jest.fn().mockResolvedValue({ inventory: { uuid: sessionId, accountUuid } })
    },
    queryAccountAction: {
      call: jest.fn().mockResolvedValue({ inventories: [{ type: 'Normal' }] })
    },
    queryCCSCertificateAction: { call: jest.fn().mockResolvedValue({ inventories: [] }) },
    zsSession: {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({})
    },
    dataProtectionService: { checkDataProtectionStatus: jest.fn() }
  }
  Object.assign(service, mocks, {
    context: {
      req: { headers: { 'user-agent': 'Chrome/120.0' }, ip: '127.0.0.1' }
    }
  })
  return { service, mocks }
}

describe('LoginByAccountService', () => {
  it.each<[string, SessionInventory]>([
    ['no userUuid', { uuid: sessionId, accountUuid }],
    ['a different userUuid', { uuid: sessionId, accountUuid, userUuid: 'old-user-id' }]
  ])('uses the account identity when upstream returns %s', async (_name, inventory) => {
    const { service, mocks } = createService()
    mocks.LoginByAccount.call.mockResolvedValue({ inventory })

    const response = await service.action(input)

    expect(response).toEqual({
      sessionId,
      accountUuid,
      userUuid: accountUuid,
      currentIdentity: Identity.NormalAccount
    })
    expect(mocks.zsSession.create).toHaveBeenCalledWith({
      sessionId,
      userId: accountUuid,
      accountId: accountUuid,
      identity: Identity.NormalAccount,
      type: 'Account',
      createDate: expect.any(Date)
    })
    expect(mocks.dataProtectionService.checkDataProtectionStatus).toHaveBeenCalledWith(sessionId)
  })

  it('preserves the admin identity', async () => {
    const { service, mocks } = createService()
    await service.action({ ...input, accountName: 'admin' })
    expect(mocks.zsSession.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: accountUuid, identity: Identity.Admin })
    )
  })

  it('uses the account identity in the certificate query', async () => {
    const { service, mocks } = createService()
    await service.action({ ...input, systemTags: ['ccs'] })
    expect(mocks.queryCCSCertificateAction.call).toHaveBeenCalledWith(
      { conditions: [{ key: 'userCertificateRefs.userUuid', value: accountUuid }] },
      { sessionId }
    )
  })

  it('does not insert an existing session again', async () => {
    const { service, mocks } = createService()
    mocks.zsSession.findOne.mockResolvedValue({ accountId: accountUuid })
    await service.action(input)
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })

  it.each<[string, SessionInventory | undefined, string]>([
    ['missing inventory', undefined, 'uuid, accountUuid'],
    ['missing uuid', { accountUuid }, 'uuid'],
    ['missing accountUuid', { uuid: sessionId }, 'accountUuid'],
    ['empty uuid', { uuid: '', accountUuid }, 'uuid'],
    ['empty accountUuid', { uuid: sessionId, accountUuid: '' }, 'accountUuid']
  ])('rejects %s before querying or persisting identity', async (_name, inventory, fields) => {
    const { service, mocks } = createService()
    mocks.LoginByAccount.call.mockResolvedValue({ inventory })
    await expect(service.action(input)).rejects.toThrow(
      `Account login response is missing required session field(s): ${fields}`
    )
    expect(mocks.queryAccountAction.call).not.toHaveBeenCalled()
    expect(mocks.queryCCSCertificateAction.call).not.toHaveBeenCalled()
    expect(mocks.zsSession.findOne).not.toHaveBeenCalled()
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
    expect(mocks.dataProtectionService.checkDataProtectionStatus).not.toHaveBeenCalled()
  })

  it('propagates an upstream login failure without creating a local session', async () => {
    const { service, mocks } = createService()
    const error = new Error('Account login rejected')
    mocks.LoginByAccount.call.mockRejectedValue(error)
    await expect(service.action(input)).rejects.toBe(error)
    expect(mocks.queryAccountAction.call).not.toHaveBeenCalled()
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })

  it('propagates a persistence failure without returning login success', async () => {
    const { service, mocks } = createService()
    const error = new Error('Session insert failed')
    mocks.zsSession.create.mockRejectedValue(error)
    await expect(service.action(input)).rejects.toBe(error)
    expect(mocks.dataProtectionService.checkDataProtectionStatus).not.toHaveBeenCalled()
  })
})
