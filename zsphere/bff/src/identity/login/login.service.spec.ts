import { Identity } from '@/identity/model/login.model'

import { LoginService } from './login.service'

jest.mock('@/base/action-service', () => ({ ActionService: class {} }))
jest.mock('@/api/zstack/GetTwoFactorAuthenticationStateAction', () => ({
  GetTwoFactorAuthenticationStateAction: class {}
}))
jest.mock('@/model/zs-session.model', () => ({ ZsSession: class {} }))

const sessionId = '11111111111111111111111111111111'

type SessionRecord = {
  accountId: string
  userId?: string
  identity?: Identity
}

function createService(existingSession: SessionRecord | null = null) {
  const service = new LoginService()
  const mockFindOne = jest.fn()
  mockFindOne.mockResolvedValue(existingSession ? { dataValues: existingSession } : null)

  Object.assign(service as unknown as Record<string, unknown>, {
    getZsSession: jest.fn().mockReturnValue({
      findOne: mockFindOne
    }),
    getTwoFactorAuthenticationStateAction: {
      call: jest.fn()
    }
  })

  return { service, mockFindOne }
}

describe('LoginService', () => {
  it('returns session user by accountId even when legacy userId differs', async () => {
    const { service, mockFindOne } = createService({
      accountId: 'account-legacy',
      userId: 'user-old',
      identity: Identity.NormalAccount
    })

    const response = await service.getUserBySessionId(sessionId)

    expect(mockFindOne).toHaveBeenCalledWith({ where: { sessionId } })
    expect(response).toEqual({
      sessionId,
      accountUuid: 'account-legacy',
      userUuid: 'account-legacy',
      currentIdentity: Identity.NormalAccount
    })
  })

  it('returns null when session is missing', async () => {
    const { service, mockFindOne } = createService(null)
    mockFindOne.mockResolvedValue(null)

    const response = await service.getUserBySessionId(sessionId)

    expect(response).toBeNull()
  })
})
