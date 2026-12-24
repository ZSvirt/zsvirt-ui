import { Injectable } from '@nestjs/common'

import { QueryAdvance } from './base/query-advance'
import { ActionInfo } from './base/types'

@Injectable()
export class GetLicenseUsagesAction extends QueryAdvance {
  async call(
    params: GetLicenseUsagesActionParam,
    _info: ActionInfo = {},
    needRecord = true
  ): Promise<GetLicenseUsagesResult> {
    const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
      _info,
      needRecord,
      GetLicenseUsagesAction.name,
      params
    )
    const paramString = this.genParamStringForGet(params, [
      'systemTags',
      'userTags',
      'sessionId',
      'accessKeyId',
      'accessKeySecret',
      'requestIp',
      'timeout'
    ])
    const httpRequestPromise = this.zsHttpService.get(`/licenses/usages${paramString}`, {
      ..._info,
      apiId,
      actionId,
      sessionId
    })
    return this.postAction<GetLicenseUsagesResult>(
      {
        ..._info,
        apiId,
        actionId,
        sessionId
      },
      httpRequestPromise,
      needRecord,
      apiRecord
    )
  }
}

export interface GetLicenseUsagesActionParam {
  licenseTypes?: unknown[]
  systemTags?: unknown[]
  userTags?: unknown[]
  sessionId?: string
  accessKeyId?: string
  accessKeySecret?: string
  requestIp?: string
  timeout?: number
}

export interface GetLicenseUsagesResult {
  results?: LicenseModuleUsage[]
}

export interface LicenseUsageDetail {
  usage?: number
  usedBy?: string
}

export interface LicenseQuotaUsage {
  available?: number
  quota?: number
  quotaType?: string
  usageDetails?: LicenseUsageDetail[]
  used?: number
}

export interface LicenseModuleUsage {
  module?: string
  primaryQuotaType?: string
  usages?: LicenseQuotaUsage[]
}
