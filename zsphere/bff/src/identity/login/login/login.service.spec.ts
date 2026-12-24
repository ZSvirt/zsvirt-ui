import { Identity } from '@/identity/model/login.model'
import { Decrypt } from '@/utils/aesCipher'

import { LogInService } from './login.service'

jest.mock('@nestjs/sequelize', () => ({ InjectModel: () => () => {} }))
jest.mock('@/model/zs-session.model', () => ({ ZsSession: class {} }))
jest.mock('@/api/zstack/base/query-base', () => ({ Op: { eq: 'eq' } }))
jest.mock('@/api/zstack/LogInAction', () => ({ LogInAction: class {} }))
jest.mock('@/api/zstack/QueryAccountAction', () => ({ QueryAccountAction: class {} }))
jest.mock('@/api/zstack/QueryCCSCertificateAction', () => ({ QueryCCSCertificateAction: class {} }))
jest.mock('@/common/trans/zs-http-service/zs-http-service.service', () => ({
  ZsHttpService: class {}
}))
jest.mock('@/zstack-cloud-code/crypto-compliance/data-protection/data-protection.service', () => ({
  DataProtectionService: class {}
}))
jest.mock('@/utils/aesCipher', () => ({
  Decrypt: jest.fn()
}))

type ActionMock<T> = {
  call: jest.Mock<Promise<T>, unknown[]>
}

type SessionModelMock = {
  findOne: jest.Mock<Promise<unknown>, unknown[]>
  create: jest.Mock<Promise<unknown>, unknown[]>
}

interface LogInServiceMocks {
  logInAction: ActionMock<{ inventory: Record<string, string> }>
  queryAccountAction: ActionMock<{ inventories?: Array<{ type?: string; name?: string }> }>
  queryCCSCertificateAction: ActionMock<{ inventories: unknown[] }>
  zsSession: SessionModelMock
  dataProtectionService: { checkDataProtectionStatus: jest.Mock }
}

const createService = ({
  loginResult = { uuid: 'session-1', accountUuid: 'account-1' },
  upstreamFailure,
  existingSession = null
}: {
  loginResult?: Record<string, string>
  upstreamFailure?: Error
  existingSession?: unknown
} = {}) => {
  const service = new LogInService()
  const mocks: LogInServiceMocks = {
    logInAction: {
      call: upstreamFailure
        ? jest.fn().mockRejectedValue(upstreamFailure)
        : jest.fn().mockResolvedValue({ inventory: loginResult })
    },
    queryAccountAction: {
      call: jest
        .fn()
        .mockResolvedValue({ inventories: [{ type: 'Normal', name: 'normal-account' }] })
    },
    queryCCSCertificateAction: {
      call: jest.fn().mockResolvedValue({ inventories: [] })
    },
    zsSession: {
      findOne: jest.fn().mockResolvedValue(existingSession),
      create: jest.fn().mockResolvedValue(undefined)
    },
    dataProtectionService: { checkDataProtectionStatus: jest.fn() }
  }

  Object.assign(service as unknown as Record<string, unknown>, mocks, {
    context: {
      req: { headers: { 'user-agent': 'Chrome/120.0' }, ip: '127.0.0.1' }
    }
  })

  return { service, mocks }
}

const input = {
  username: 'admin',
  password: 'enc-pass',
  loginType: 'ldap'
}

const mockDecrypt = Decrypt as jest.Mock
mockDecrypt.mockImplementation(pwd => `decrypted-${String(pwd)}`)

describe('LogInService', () => {
  it('uses accountUuid when upstream userUuid is missing and persists both account fields', async () => {
    const { service, mocks } = createService()

    const response = await service.action(input)

    expect(mocks.logInAction.call).toHaveBeenCalledWith(
      expect.objectContaining({
        password: 'decrypted-enc-pass'
      })
    )
    expect(response).toEqual({
      accountUuid: 'account-1',
      userUuid: 'account-1',
      sessionId: 'session-1',
      currentIdentity: Identity.Admin
    })
    expect(mocks.zsSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 'session-1',
        userId: 'account-1',
        accountId: 'account-1',
        identity: Identity.Admin,
        type: 'Account'
      })
    )
  })

  it.each<[string, Record<string, string>]>([
    ['missing uuid', { accountUuid: 'account-1' }],
    ['missing accountUuid', { uuid: 'session-1' }]
  ])('throws when upstream inventory misses %s and skips persistence', async (_name, inventory) => {
    const expectedMissingField = {
      'missing uuid': 'uuid',
      'missing accountUuid': 'accountUuid'
    }[_name]

    const { service, mocks } = createService({ loginResult: inventory })

    await expect(service.action(input)).rejects.toThrow(
      `Account login response is missing required session field(s): ${expectedMissingField}`
    )

    expect(mocks.queryAccountAction.call).not.toHaveBeenCalled()
    expect(mocks.zsSession.findOne).not.toHaveBeenCalled()
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })

  it('does not write db when upstream login fails', async () => {
    const error = new Error('upstream login failed')
    const { service, mocks } = createService({ upstreamFailure: error })

    await expect(service.action(input)).rejects.toBe(error)
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
    expect(mocks.dataProtectionService.checkDataProtectionStatus).not.toHaveBeenCalled()
  })

  it('does not insert again when session already exists', async () => {
    const { service, mocks } = createService({
      existingSession: { accountId: 'account-1' }
    })

    await service.action(input)

    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })
})
