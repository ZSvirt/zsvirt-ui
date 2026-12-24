import { Identity } from '@/identity/model/login.model'

import { LoginOAuthService } from './login-oauth'

jest.mock('uuid', () => ({
  v4: () => 'test-uuid'
}))

jest.mock('@nestjs/sequelize', () => ({
  InjectModel: () => () => {}
}))

jest.mock('@/model/zs-session.model', () => ({
  ZsSession: class ZsSession {}
}))

jest.mock('@/api/zstack/base/query-base', () => ({
  Op: { eq: 'eq' }
}))

jest.mock('@/api/zstack/QueryAccountAction', () => ({
  QueryAccountAction: class QueryAccountAction {}
}))

jest.mock('@/api/zstack/ValidateSessionAction', () => ({
  ValidateSessionAction: class ValidateSessionAction {}
}))

jest.mock('@/common/trans/zs-http-service/zs-http-service.service', () => ({
  ZsHttpService: class ZsHttpService {}
}))

type ActionMock<T> = {
  call: jest.Mock<Promise<T>, unknown[]>
}

type SessionModelMock = {
  findOne: jest.Mock<Promise<unknown>, unknown[]>
  create: jest.Mock<Promise<unknown>, unknown[]>
}

interface LoginOAuthServiceMocks {
  validateSessionAction: ActionMock<{ valid?: boolean }>
  queryAccountAction: ActionMock<{ inventories?: Array<{ name?: string; type?: string }> }>
  zsSession: SessionModelMock
}

const createService = ({
  valid = true,
  accountResult = {
    inventories: [{ name: 'normal-account', type: 'Normal' }]
  },
  existingSession = null,
  validateSessionError
}: {
  valid?: boolean
  accountResult?: { inventories?: Array<{ name?: string; type?: string }> } | Error
  existingSession?: unknown
  validateSessionError?: Error
} = {}) => {
  const service = new LoginOAuthService()
  const mocks: LoginOAuthServiceMocks = {
    validateSessionAction: {
      call: validateSessionError
        ? jest.fn().mockRejectedValue(validateSessionError)
        : jest.fn().mockResolvedValue({ valid })
    },
    queryAccountAction: {
      call:
        accountResult instanceof Error
          ? jest.fn().mockRejectedValue(accountResult)
          : jest.fn().mockResolvedValue(accountResult)
    },
    zsSession: {
      findOne: jest.fn().mockResolvedValue(existingSession),
      create: jest.fn().mockResolvedValue(null)
    }
  }

  Object.assign(service as unknown as Record<string, unknown>, mocks)

  return { service, mocks }
}

const loginInput = {
  userUuid: 'ignored-user',
  sessionId: 'session-1',
  accountUuid: 'account-1',
  loginType: 'iam1'
}

describe('LoginOAuthService', () => {
  it('reuses existing session and keeps account identity, including legacy userId', async () => {
    const { service, mocks } = createService({
      existingSession: {
        sessionId: 'session-1',
        userId: 'legacy-user',
        accountId: 'legacy-account',
        identity: Identity.Admin,
        type: 'Account'
      }
    })

    const response = await service.action(loginInput)

    expect(response).toEqual({
      isLogined: true,
      accountUuid: 'legacy-account',
      userUuid: 'legacy-account',
      sessionId: 'session-1',
      currentIdentity: Identity.Admin
    })
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })

  it('succeeds and writes both account fields to db, and ignores input userUuid', async () => {
    const { service, mocks } = createService()

    const response = await service.action(loginInput)

    expect(response).toEqual({
      isLogined: true,
      accountUuid: 'account-1',
      userUuid: 'account-1',
      sessionId: 'session-1',
      currentIdentity: Identity.NormalAccount
    })
    expect(mocks.zsSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 'session-1',
        userId: 'account-1',
        accountId: 'account-1',
        identity: Identity.NormalAccount,
        type: 'Account'
      })
    )
  })

  it('does not create a local session when the upstream session is invalid', async () => {
    const { service, mocks } = createService({ valid: false })

    await expect(service.action(loginInput)).resolves.toEqual({ isLogined: false })

    expect(mocks.queryAccountAction.call).not.toHaveBeenCalled()
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })

  it('does not create a privileged local session when account lookup fails', async () => {
    const accountError = new Error('query account failed')
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    const { service, mocks } = createService({
      accountResult: accountError
    })

    await expect(service.action(loginInput)).resolves.toEqual({ isLogined: false })

    expect(mocks.zsSession.create).not.toHaveBeenCalled()
    expect(consoleError).toHaveBeenCalledWith('Failed to query account during IAM1 OAuth login', {
      accountUuid: 'account-1',
      error: accountError
    })
    consoleError.mockRestore()
  })

  it('fails fast when sessionId is empty and does not write db', async () => {
    const { service, mocks } = createService()

    await expect(service.action({ ...loginInput, sessionId: '' })).rejects.toThrow(
      'Account login response is missing required session field(s): uuid'
    )

    expect(mocks.validateSessionAction.call).not.toHaveBeenCalled()
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })

  it('fails fast when accountUuid is empty and does not write db', async () => {
    const { service, mocks } = createService()

    await expect(service.action({ ...loginInput, accountUuid: '' })).rejects.toThrow(
      'Account login response is missing required session field(s): accountUuid'
    )

    expect(mocks.validateSessionAction.call).not.toHaveBeenCalled()
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })

  it('returns isLogined false when account lookup has no entries', async () => {
    const { service, mocks } = createService({
      accountResult: { inventories: [] }
    })

    await expect(service.action(loginInput)).resolves.toEqual({ isLogined: false })

    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })

  it('returns isLogined false when account lookup returns incomplete account fields', async () => {
    const { service, mocks } = createService({
      accountResult: { inventories: [{}] }
    })

    await expect(service.action(loginInput)).resolves.toEqual({ isLogined: false })

    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })

  it('propagates database create failure', async () => {
    const error = new Error('session create failed')
    const { service, mocks } = createService()
    mocks.zsSession.create.mockRejectedValue(error)

    await expect(service.action(loginInput)).rejects.toBe(error)
    expect(mocks.zsSession.create).toHaveBeenCalled()
  })

  it('propagates validateSession failure', async () => {
    const error = new Error('validate failed')
    const { service, mocks } = createService({ validateSessionError: error })

    await expect(service.action(loginInput)).rejects.toBe(error)
    expect(mocks.queryAccountAction.call).not.toHaveBeenCalled()
    expect(mocks.zsSession.create).not.toHaveBeenCalled()
  })
})
