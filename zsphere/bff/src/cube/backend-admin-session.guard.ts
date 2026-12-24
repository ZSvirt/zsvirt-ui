import { setTimeout as delay } from 'node:timers/promises'

import { HttpService } from '@nestjs/axios'
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { isAxiosError } from 'axios'
import type { FastifyRequest } from 'fastify'

import { GlobalIdentityEnum } from '@/global/global.model'

const SESSION_UUID = /^[0-9a-f]{32}$/i
const RENEWAL_JOB_PATH = /^(?:\/zstack\/v1)?\/api-jobs\/([0-9a-f]{32})$/i

function renewalJobUrl(base: string, receipt: unknown): string {
  if (
    !receipt ||
    typeof receipt !== 'object' ||
    !('location' in receipt) ||
    typeof receipt.location !== 'string'
  ) {
    throw new ServiceUnavailableException('Missing backend session renewal job')
  }

  let location: URL
  try {
    location = new URL(receipt.location, `${base}/zstack/v1/`)
  } catch {
    throw new ServiceUnavailableException('Invalid backend session renewal job')
  }
  const job = RENEWAL_JOB_PATH.exec(location.pathname)
  if (!job || !['http:', 'https:'].includes(location.protocol) || location.search || location.hash) {
    throw new ServiceUnavailableException('Invalid backend session renewal job')
  }

  // Send the OAuth header only to the configured management node.
  return `${base}/zstack/v1/api-jobs/${job[1]}`
}

@Injectable()
export class BackendAdminSessionGuard implements CanActivate {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { headers } = context.switchToHttp().getRequest<FastifyRequest>()
    try {
      await this.requireDefaultAdmin(headers['x-session-id'])
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw new ForbiddenException('Only the default admin can update Cube configuration')
      }
      throw error
    }
    return true
  }

  /** Verifies a live management-node session and returns its validated ID for application checks. */
  async requireDefaultAdmin(sessionId: unknown): Promise<string> {
    if (typeof sessionId !== 'string' || !SESSION_UUID.test(sessionId)) {
      throw new UnauthorizedException('A valid backend session is required')
    }

    const base = this.configService.getOrThrow<string>('ZS_MN_SERVER').replace(/\/$/, '')
    const path = `${base}/zstack/v1/accounts/sessions/${sessionId}`
    const signal = AbortSignal.timeout(10_000)
    const options = {
      headers: { Authorization: `OAuth ${sessionId}` },
      signal,
      maxRedirects: 0
    }
    const { status: validationStatus, data: validation } = await this.request(() =>
      this.httpService.axiosRef.get<unknown>(`${path}/valid`, options)
    )
    if (
      validationStatus !== 200 ||
      !validation ||
      typeof validation !== 'object' ||
      !('valid' in validation) ||
      typeof validation.valid !== 'boolean'
    ) {
      throw new ServiceUnavailableException('Invalid backend session validation response')
    }
    if (!validation.valid) {
      throw new UnauthorizedException('A valid backend session is required')
    }

    let renewal = await this.request(() =>
      this.httpService.axiosRef.put<unknown>(
        `${path}/renew`,
        { renewSession: { sessionUuid: sessionId } },
        options
      )
    )
    if (renewal.status === 202) {
      const jobUrl = renewalJobUrl(base, renewal.data)
      while (renewal.status === 202 && !signal.aborted) {
        renewal = await this.request(() => this.httpService.axiosRef.get<unknown>(jobUrl, options))
        if (renewal.status === 202) await delay(200)
      }
      if (signal.aborted) throw new ServiceUnavailableException('Backend session renewal timed out')
    }

    const { status, data } = renewal
    const inventory =
      status === 200 && data && typeof data === 'object' && 'inventory' in data
        ? data.inventory
        : undefined
    if (
      !inventory ||
      typeof inventory !== 'object' ||
      !('uuid' in inventory) ||
      inventory.uuid !== sessionId ||
      !('accountUuid' in inventory) ||
      typeof inventory.accountUuid !== 'string'
    ) {
      throw new ServiceUnavailableException('Invalid backend session identity response')
    }
    if (inventory.accountUuid !== GlobalIdentityEnum.ADMIN_UUID) {
      throw new ForbiddenException('Only the default admin can perform this operation')
    }
    return sessionId
  }

  private async request(
    call: () => Promise<{ status: number; data: unknown }>
  ): Promise<{ status: number; data: unknown }> {
    try {
      return await call()
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined
      if (status === 401 || status === 403) {
        throw new UnauthorizedException('A valid backend session is required')
      }
      // Axios errors contain the Authorization header and session-bearing URL.
      // Keep transport diagnostics without propagating credentials to exception logging.
      const cause = new Error('Backend session request failed')
      if (isAxiosError(error)) {
        Object.assign(cause, { code: error.code, status: error.response?.status })
      }
      throw new ServiceUnavailableException('Backend session verification is unavailable', {
        cause
      })
    }
  }
}
