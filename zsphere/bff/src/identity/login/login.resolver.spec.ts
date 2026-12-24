import { Test, TestingModule } from '@nestjs/testing'

import { LoginByAccountService } from './login-by-account/login-by-account.service'
import { LoginOAuthService } from './login-oauth/login-oauth'
import { LoginResolver } from './login.resolver'
import { LoginService } from './login.service'
import { LogInService } from './login/login.service'

describe('LoginResolver', () => {
  let resolver: LoginResolver

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoginResolver,
        { provide: LoginService, useValue: {} },
        { provide: LogInService, useValue: {} },
        { provide: LoginByAccountService, useValue: {} },
        { provide: LoginOAuthService, useValue: {} }
      ]
    }).compile()

    resolver = module.get<LoginResolver>(LoginResolver)
  })

  it('should be defined', () => {
    expect(resolver).toBeDefined()
  })
})
