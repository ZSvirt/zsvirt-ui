import { setTimeout as delay } from 'node:timers/promises'

import { HttpService } from '@nestjs/axios'
import { Injectable, Inject, Scope } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { CONTEXT } from '@nestjs/graphql'
import { ApolloError } from 'apollo-server-errors'
import { isAxiosError } from 'axios'
import type { AxiosError, AxiosRequestConfig } from 'axios'
import * as _ from 'lodash'
import { firstValueFrom } from 'rxjs'

import { ActionInfo, GetActionInfo, PostActionInfo } from '@/api/zstack/base/types'
import { PubSubService } from '@/common/pub-sub/pub-sub.service'

import { WebhookCallbackService } from '../../../api/zstack/base/webhook-callback.service'
import { Logger } from '../../logger/logger.decorator'
import { ZSLoggerService } from '../../logger/logger.service'
import { genUuid } from '../../../utils'
import {
  hasZnsWriteBusinessCode,
  znsWriteField,
  znsWriteHttpFailure,
  znsWriteHttpStatus,
  znsWriteIdentifier,
  ZnsWriteHttpError
} from './zns-write-diagnostics'

export class ManagementWriteOutcomeUnknownError extends ApolloError {
  constructor() {
    super('Management node write response was not received', 'MANAGEMENT_WRITE_OUTCOME_UNKNOWN')
  }
}

interface ManagementHttpResponse {
  status: number
  data: unknown
}

const observeHttpStatus = {
  maxRedirects: 0,
  validateStatus: () => true
}

function lostManagementResponse(error: AxiosError, signal: AbortSignal) {
  return !error.response && (Boolean(error.request) || signal.aborted)
}

@Injectable({ scope: Scope.DEFAULT })
export class ZsHttpService {
  @Inject() private configService: ConfigService
  @Inject(CONTEXT) private context
  @Inject() private readonly httpService: HttpService
  @Inject() pubSubService: PubSubService
  @Inject() webhookCallbackService: WebhookCallbackService
  @Logger(ZsHttpService.name) private logger: ZSLoggerService
  stringify(data: any) {
    if (typeof data === 'string') {
      return data
    }
    return JSON.stringify(data)
  }

  // 用于安全地从 context 获取指定的 HTTP 头部信息
  private getHeader(headerName: string): string | undefined {
    const headers = this.context?.req?.headers || this.context?.headers
    return headers?.[headerName]
  }

  // A lost response does not prove a management-node operation failed.
  async requestWithStatus(
    method: 'GET' | 'DELETE',
    apiPath: string,
    info: ActionInfo & { signal: AbortSignal }
  ): Promise<ManagementHttpResponse | undefined> {
    const response =
      method === 'GET'
        ? await this.get<ManagementHttpResponse | null>(
            apiPath,
            { ...info, throwOnPermissionDenied: true },
            observeHttpStatus,
            error => (lostManagementResponse(error, info.signal) ? null : undefined)
          )
        : await this.delete(apiPath, info, info.signal)
    if (response) return { status: response.status, data: response.data }
  }

  async get<T = any>(
    apiPath: string,
    { apiId, actionId, sessionId, throwOnPermissionDenied, signal }: GetActionInfo = {},
    options?: Pick<AxiosRequestConfig, 'maxRedirects' | 'validateStatus'>,
    classifyTransportError?: (error: AxiosError) => T | undefined
  ): Promise<T> {
    // 进来的 apiPath 开头可能会带 /，因此需要去掉。http://192.0.2.28:8080/zstack/v1//vm-instances/candidate-destinations
    apiPath = apiPath.replace(/^\//, '')
    const apiInspector: boolean = this.configService.get<string>('API_INSPECTOR') === 'true'
    const headers = {
      'Content-Type': 'application/json'
    }

    // 只添加有效的头部值
    const xForwardedFor = this.getHeader('x-forwarded-for')
    const userAgent = this.getHeader('user-agent')
    const xRealIp = this.getHeader('x-real-ip')

    const xSessionId = this.getHeader('x-session-id')
    const xJobId = this.getHeader('x-job-id')
    const traceId = this.getHeader('trace_id')

    if (xForwardedFor) {
      headers['X-Forwarded-For'] = xForwardedFor
    }
    if (userAgent) {
      headers['User-Agent'] = userAgent
    }

    // X-Request-Ip 用来处理IP黑白名单限制 （前后端约定）
    if (xRealIp) {
      headers['X-Request-Ip'] = _.get(_.split(xForwardedFor, ','), '0', xRealIp) || xRealIp
    }

    if (!sessionId) {
      sessionId = xSessionId
    }
    if (sessionId) {
      headers['Authorization'] = `OAuth ${sessionId}`
    }

    if (!actionId) {
      actionId = xJobId
    }

    if (!apiId) {
      apiId = genUuid()
    }

    headers['X-Job-UUID'] = apiId

    const reqPath = `${this.configService.get<string>('ZS_MN_SERVER')}/zstack/v1/${apiPath}`
    const redactTransport = Boolean(throwOnPermissionDenied || signal || classifyTransportError)

    if (!apiPath.endsWith('/valid')) {
      this.logger.debugJson({
        method: 'GET',
        traceId,
        ...(redactTransport ? {} : { sessionId }),
        mainJobId: actionId,
        apiId,
        type: 'request',
        apiPath
      })
    }
    let resp
    try {
      if (apiInspector) {
        try {
          this.pubSubService.apiInspector({
            sessionId,
            payload: {
              traceId,
              apiId,
              type: 'Request',
              method: 'GET',
              timestamp: new Date().getTime(),
              reqPath: reqPath,
              sdkName: this.getCallerSdkName()
            }
          })
        } catch (error) {
          this.logger.error(error)
        }
      }
      resp = await firstValueFrom(
        this.httpService.get(reqPath, { headers, ...(signal && { signal }), ...options })
      )
      if (!apiPath.endsWith('/valid')) {
        this.logger.debugJson({
          method: 'GET',
          traceId,
          ...(redactTransport ? {} : { sessionId }),
          mainJobId: actionId,
          apiId,
          type: 'response',
          apiPath
        })
        if (apiInspector) {
          try {
            this.pubSubService.apiInspector({
              sessionId,
              payload: {
                traceId,
                apiId,
                type: 'Response',
                method: 'GET',
                timestamp: new Date().getTime(),
                ...(!redactTransport && { response: JSON.stringify(resp?.data) })
              }
            })
          } catch (error) {
            this.logger.error(error)
          }
        }
      }
    } catch (e) {
      const transportError = redactTransport && isAxiosError(e) ? e : undefined
      this.logger.errorJson({
        method: 'GET',
        traceId,
        ...(redactTransport ? {} : { sessionId }),
        mainJobId: actionId,
        apiId,
        type: 'response',
        apiPath,
        error: redactTransport
          ? { code: transportError?.code, status: transportError?.response?.status }
          : e
      })
      if (classifyTransportError && transportError) {
        const classified = classifyTransportError(transportError)
        if (classified !== undefined) {
          return classified
        }
      }
      const data = e?.response?.data
      // todo 优化gql动态字段 1006 无权限访问
      // 特殊的get接口需要暴露SYS.1006 报错
      const apiPathList = ['twofactorauthentication/secret']
      if (
        data?.error?.code === 'SYS.1006' &&
        !throwOnPermissionDenied &&
        !apiPathList.find(it => apiPath.indexOf(it) > -1)
      ) {
        return { data: { inventories: [] }, status: 200 } as any
      }
      const fallback = redactTransport && e instanceof Error ? e.message : e
      throw new ApolloError(this.stringify(data?.error || data || fallback))
    }
    return resp
  }

  async post(
    apiPath: string,
    data,
    { apiId, actionId, sessionId, trackWriteOutcome }: PostActionInfo = {}
  ) {
    apiPath = apiPath.replace(/^\//, '')
    const apiInspector: boolean = this.configService.get<string>('API_INSPECTOR') === 'true'
    const host = this.configService.get<string>('HOST')
    const port = this.configService.get<string>('PORT')
    const webhookUrl = `http://${host}:${port}/webhook`
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Web-Hook': webhookUrl
    }
    // 记录 webhook URL，便于排查问题
    if (apiId && !trackWriteOutcome) {
      this.logger.debugJson({
        method: 'POST',
        apiId,
        webhookUrl,
        host,
        port,
        type: 'webhook_config'
      })
    }

    // 只添加有效的头部值
    const xForwardedFor = this.getHeader('x-forwarded-for')
    const userAgent = this.getHeader('user-agent')
    const xRealIp = this.getHeader('x-real-ip')

    const xSessionId = this.getHeader('x-session-id')
    const xJobId = this.getHeader('x-job-id')
    const traceId = this.getHeader('trace_id')

    if (xForwardedFor) {
      headers['X-Forwarded-For'] = xForwardedFor
    }
    if (userAgent) {
      headers['User-Agent'] = userAgent
    }

    // X-Request-Ip 用来处理IP黑白名单限制 （前后端约定）
    if (xRealIp) {
      headers['X-Request-Ip'] = _.get(_.split(xForwardedFor, ','), '0', xRealIp) || xRealIp
    }

    if (!sessionId) {
      sessionId = xSessionId
    }
    if (sessionId) {
      headers['Authorization'] = `OAuth ${sessionId}`
    }

    if (!actionId) {
      actionId = xJobId
    }

    if (!apiId) {
      apiId = genUuid()
    }

    headers['X-Job-UUID'] = apiId

    const reqPath = `${this.configService.get<string>('ZS_MN_SERVER')}/zstack/v1/${apiPath}`
    const trackedDiagnostics = trackWriteOutcome
      ? {
          traceId: znsWriteIdentifier(traceId, sessionId),
          mainJobId: znsWriteIdentifier(actionId, sessionId),
          apiId: znsWriteIdentifier(apiId, sessionId)
        }
      : undefined

    this.logger.debugJson({
      method: 'POST',
      ...(trackedDiagnostics
        ? { ...trackedDiagnostics, type: 'request' }
        : { traceId, sessionId, mainJobId: actionId, apiId, type: 'request', apiPath })
    })
    let resp
    try {
      if (apiInspector) {
        try {
          this.pubSubService.apiInspector({
            sessionId,
            payload: {
              traceId: trackedDiagnostics ? trackedDiagnostics.traceId : traceId,
              apiId: trackedDiagnostics ? trackedDiagnostics.apiId : apiId,
              type: 'Request',
              method: 'POST',
              timestamp: new Date().getTime(),
              ...(trackWriteOutcome ? {} : { reqPath, body: JSON.stringify(data) }),
              sdkName: this.getCallerSdkName()
            }
          })
          // The ordinary webhook inspector publishes the entire callback body.
          if (!trackWriteOutcome) {
            this.webhookCallbackService.update(apiId, {
              sessionId,
              method: 'POST'
            })
          }
        } catch (error) {
          this.logger.error(
            trackWriteOutcome ? 'Failed to publish ZNS write inspector request' : error
          )
        }
      }
      resp = await firstValueFrom(
        this.httpService.post(reqPath, data, {
          headers,
          ...(trackWriteOutcome && { timeout: 30_000, maxRedirects: 0 })
        })
      )
      if (apiInspector) {
        try {
          this.pubSubService.apiInspector({
            sessionId,
            payload: {
              traceId: trackedDiagnostics ? trackedDiagnostics.traceId : traceId,
              apiId: trackedDiagnostics ? trackedDiagnostics.apiId : apiId,
              type: (
                trackWriteOutcome ? resp?.status === 202 : this._isWebhookCallbackData(resp?.data)
              )
                ? 'WaitingWebHook'
                : 'Response',
              method: 'POST',
              timestamp: new Date().getTime(),
              response: JSON.stringify(
                trackWriteOutcome ? { status: znsWriteHttpStatus(resp?.status) } : resp?.data
              )
            }
          })
        } catch (error) {
          this.logger.error(
            trackWriteOutcome ? 'Failed to publish ZNS write inspector response' : error
          )
        }
      }
    } catch (e) {
      if (trackedDiagnostics) {
        const response = znsWriteField(e, 'response')
        const failure = znsWriteHttpFailure(response, sessionId)
        const { status, code } = failure
        this.logger.errorJson({
          method: 'POST',
          ...trackedDiagnostics,
          type: 'response',
          error: { status, code }
        })
        const missingResponse = isAxiosError(e) && e.request && !e.response
        const gatewayFailure = status === 502 || status === 503 || status === 504
        if (
          missingResponse ||
          (gatewayFailure && !hasZnsWriteBusinessCode(znsWriteField(response, 'data')))
        ) {
          throw new ManagementWriteOutcomeUnknownError()
        }
        throw new ZnsWriteHttpError(failure)
      }
      this.logger.errorJson({
        method: 'POST',
        traceId,
        sessionId,
        mainJobId: actionId,
        apiId,
        type: 'response',
        apiPath,
        error: e
      })
      const data = e?.response?.data
      throw new ApolloError(this.stringify(data?.error || data))
    }
    return resp
  }

  async put<T = any>(
    apiPath: string,
    data,
    { apiId = undefined, actionId = undefined, sessionId = undefined }: ActionInfo = {},
    completion: 'webhook' | 'poll' = 'webhook'
  ): Promise<T> {
    apiPath = apiPath.replace(/^\//, '')
    const apiInspector: boolean = this.configService.get<string>('API_INSPECTOR') === 'true'
    const host = this.configService.get<string>('HOST')
    const port = this.configService.get<string>('PORT')
    const webhookUrl = `http://${host}:${port}/webhook`
    const headers: Record<string, string> = {
      'Content-Type': 'application/json; charset=utf-8'
    }
    if (completion === 'webhook') {
      headers['X-Web-Hook'] = webhookUrl
    }
    // 记录 webhook URL，便于排查问题
    if (apiId && completion === 'webhook') {
      this.logger.debugJson({
        method: 'PUT',
        apiId,
        webhookUrl,
        host,
        port,
        type: 'webhook_config'
      })
    }

    // 只添加有效的头部值
    const xForwardedFor = this.getHeader('x-forwarded-for')
    const userAgent = this.getHeader('user-agent')
    const xRealIp = this.getHeader('x-real-ip')

    const xSessionId = this.getHeader('x-session-id')
    const xJobId = this.getHeader('x-job-id')
    const traceId = this.getHeader('trace_id')

    if (xForwardedFor) {
      headers['X-Forwarded-For'] = xForwardedFor
    }
    if (userAgent) {
      headers['User-Agent'] = userAgent
    }

    // X-Request-Ip 用来处理IP黑白名单限制 （前后端约定）
    if (xRealIp) {
      headers['X-Request-Ip'] = _.get(_.split(xForwardedFor, ','), '0', xRealIp) || xRealIp
    }

    if (!sessionId) {
      sessionId = xSessionId
    }
    if (sessionId) {
      headers['Authorization'] = `OAuth ${sessionId}`
    }

    if (!actionId) {
      actionId = xJobId
    }

    if (!apiId) {
      apiId = genUuid()
    }

    headers['X-Job-UUID'] = apiId

    const reqPath = `${this.configService.get<string>('ZS_MN_SERVER')}/zstack/v1/${apiPath}`

    this.logger.debugJson({
      method: 'PUT',
      traceId,
      sessionId,
      mainJobId: actionId,
      apiId,
      type: 'request',
      apiPath
    })
    let resp
    try {
      if (apiInspector) {
        try {
          this.pubSubService.apiInspector({
            sessionId,
            payload: {
              traceId,
              apiId,
              type: 'Request',
              method: 'PUT',
              timestamp: new Date().getTime(),
              reqPath: reqPath,
              body: JSON.stringify(data),
              sdkName: this.getCallerSdkName()
            }
          })
          if (completion === 'webhook') {
            this.webhookCallbackService.update(apiId, {
              sessionId,
              method: 'PUT'
            })
          }
        } catch (error) {
          this.logger.error(error)
        }
      }
      resp = await firstValueFrom(this.httpService.put(reqPath, data, { headers }))
      if (completion === 'poll' && resp.status === 202) {
        resp = await this.pollApiResult(resp.data, apiId, headers)
      }
      if (apiInspector) {
        try {
          this.pubSubService.apiInspector({
            sessionId,
            payload: {
              traceId,
              apiId,
              type: this._isWebhookCallbackData(resp?.data) ? 'WaitingWebHook' : 'Response',
              method: 'PUT',
              timestamp: new Date().getTime(),
              response: JSON.stringify(resp?.data)
            }
          })
        } catch (error) {
          this.logger.error(error)
        }
      }
    } catch (e) {
      this.logger.errorJson({
        method: 'PUT',
        traceId,
        sessionId,
        mainJobId: actionId,
        apiId,
        type: 'response',
        apiPath,
        error: e
      })
      const data = e?.response?.data
      if (e instanceof ApolloError) {
        throw e
      }
      throw new ApolloError(this.stringify(data?.error || data || (e instanceof Error ? e.message : e)))
    }
    return resp
  }

  private async pollApiResult(
    accepted: { location?: string; apiTimeout?: number },
    apiId: string,
    headers: Record<string, string>
  ) {
    const server = this.configService.get<string>('ZS_MN_SERVER')
    if (
      typeof accepted?.location !== 'string' ||
      !Number.isFinite(accepted.apiTimeout) ||
      accepted.apiTimeout <= 0 ||
      !URL.canParse(accepted.location, `${server}/zstack/v1/`)
    ) {
      throw new ApolloError('Invalid asynchronous API response', 'API_POLLING_RESPONSE_INVALID')
    }
    const location = new URL(accepted.location, `${server}/zstack/v1/`)
    if (
      location.pathname !== `/zstack/v1/api-jobs/${apiId}` &&
      location.pathname !== `/v1/api-jobs/${apiId}`
    ) {
      throw new ApolloError('Invalid asynchronous API result location', 'API_POLLING_RESPONSE_INVALID')
    }

    // The SDK resolves the returned job path against the configured management node.
    const resultUrl = `${server}/zstack/v1/api-jobs/${apiId}`
    const deadline = Date.now() + accepted.apiTimeout
    while (Date.now() < deadline) {
      const result = await firstValueFrom(this.httpService.get(resultUrl, {
        headers,
        timeout: Math.max(1, deadline - Date.now()),
        validateStatus: status => status === 200 || status === 202 || status === 503
      }))
      if (result.status === 200) {
        return result
      }
      if (result.status === 503) {
        const error = result.data?.error
        throw new ApolloError(
          error?.description || error?.details || 'Asynchronous API failed',
          error?.code || 'API_POLLING_FAILED',
          { details: error?.details, i18nDetails: error?.i18nDetails }
        )
      }
      const remaining = deadline - Date.now()
      if (remaining > 0) {
        await delay(Math.min(1000, remaining))
      }
    }
    throw new ApolloError('Timed out waiting for asynchronous API result', 'API_POLLING_TIMEOUT')
  }

  async delete<T = any>(apiPath: string, info?: ActionInfo): Promise<T>
  async delete(
    apiPath: string,
    info: ActionInfo,
    observationSignal: AbortSignal
  ): Promise<ManagementHttpResponse | undefined>
  async delete<T>(
    apiPath: string,
    { apiId = undefined, actionId = undefined, sessionId = undefined }: ActionInfo = {},
    observationSignal?: AbortSignal
  ): Promise<T | ManagementHttpResponse | undefined> {
    apiPath = apiPath.replace(/^\//, '')
    const apiInspector: boolean = this.configService.get<string>('API_INSPECTOR') === 'true'
    const host = this.configService.get<string>('HOST')
    const port = this.configService.get<string>('PORT')
    const webhookUrl = `http://${host}:${port}/webhook`
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Web-Hook': webhookUrl
    }
    // 记录 webhook URL，便于排查问题
    if (apiId) {
      this.logger.debugJson({
        method: 'POST',
        apiId,
        webhookUrl,
        host,
        port,
        type: 'webhook_config'
      })
    }

    // 只添加有效的头部值
    const xForwardedFor = this.getHeader('x-forwarded-for')
    const userAgent = this.getHeader('user-agent')
    const xRealIp = this.getHeader('x-real-ip')

    const xSessionId = this.getHeader('x-session-id')
    const xJobId = this.getHeader('x-job-id')
    const traceId = this.getHeader('trace_id')

    if (xForwardedFor) {
      headers['X-Forwarded-For'] = xForwardedFor
    }
    if (userAgent) {
      headers['User-Agent'] = userAgent
    }

    // X-Request-Ip 用来处理IP黑白名单限制 （前后端约定）
    if (xRealIp) {
      headers['X-Request-Ip'] = _.get(_.split(xForwardedFor, ','), '0', xRealIp) || xRealIp
    }

    if (!sessionId) {
      sessionId = xSessionId
    }
    if (sessionId) {
      headers['Authorization'] = `OAuth ${sessionId}`
    }

    if (!actionId) {
      actionId = xJobId
    }

    if (!apiId) {
      apiId = genUuid()
    }

    headers['X-Job-UUID'] = apiId

    const reqPath = `${this.configService.get<string>('ZS_MN_SERVER')}/zstack/v1/${apiPath}`

    this.logger.debugJson({
      method: 'DELETE',
      traceId,
      ...(observationSignal ? {} : { sessionId }),
      mainJobId: actionId,
      apiId,
      type: 'request',
      apiPath
    })
    let resp
    try {
      if (apiInspector) {
        try {
          this.pubSubService.apiInspector({
            sessionId,
            payload: {
              traceId,
              apiId,
              type: 'Request',
              method: 'DELETE',
              timestamp: new Date().getTime(),
              reqPath: reqPath,
              sdkName: this.getCallerSdkName()
            }
          })
          this.webhookCallbackService.update(apiId, {
            sessionId,
            method: 'DELETE'
          })
        } catch (error) {
          this.logger.error(error)
        }
      }
      resp = await firstValueFrom(
        this.httpService.delete(reqPath, {
          headers,
          ...(observationSignal && { ...observeHttpStatus, signal: observationSignal })
        })
      )
      if (observationSignal) {
        this.logger.debugJson({
          method: 'DELETE',
          traceId,
          mainJobId: actionId,
          apiId,
          type: 'response',
          apiPath,
          status: resp.status
        })
      }
      if (apiInspector) {
        try {
          this.pubSubService.apiInspector({
            sessionId,
            payload: {
              traceId,
              apiId,
              type: this._isWebhookCallbackData(resp?.data) ? 'WaitingWebHook' : 'Response',
              method: 'DELETE',
              timestamp: new Date().getTime()
            }
          })
        } catch (error) {
          this.logger.error(error)
        }
      }
    } catch (e) {
      if (observationSignal) {
        const transportError = isAxiosError(e) ? e : undefined
        this.logger.errorJson({
          method: 'DELETE',
          traceId,
          mainJobId: actionId,
          apiId,
          type: 'response',
          apiPath,
          error: { code: transportError?.code, status: transportError?.response?.status }
        })
        if (transportError && lostManagementResponse(transportError, observationSignal)) return
        throw new ApolloError(
          'Management node DELETE transport failed',
          'MANAGEMENT_NODE_TRANSPORT'
        )
      }
      this.logger.errorJson({
        method: 'DELETE',
        traceId,
        sessionId,
        mainJobId: actionId,
        apiId,
        type: 'reponse',
        apiPath,
        error: e
      })
      const data = e?.response?.data
      throw new ApolloError(this.stringify(data?.error || data))
    }
    return resp
  }

  _isWebhookCallbackData(data) {
    if (data?.apiTimeout && data?.location) {
      return true
    }
    return false
  }

  getCallerSdkName() {
    const error = new Error()
    // 访问错误对象的 stack 属性以获取调用栈信息
    const stack = error.stack

    const regex = /at\s+\w+\.\w+\s+\([^:]+:\d+:\d+\)/g

    const matches = stack.match(regex)
    const sdkname =
      matches?.[matches?.length ? matches?.length - 1 : 2]
        ?.split(/\s+/)?.[1]
        ?.split('.')?.[0]
        ?.split('Action')[0] ?? ''
    return sdkname
  }
}
