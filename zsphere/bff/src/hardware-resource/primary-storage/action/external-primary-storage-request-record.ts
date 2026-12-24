import { ActionInfo } from '@/api/zstack/base/types'
import { Decrypt } from '@/utils/aesCipher'

interface ExternalPrimaryStorageParams {
  url?: string
  config?: string
}

type PasswordTransformer = (password: string) => string

const transformMdsUrlPassword = (mdsUrl: string, transform: PasswordTransformer): string =>
  mdsUrl.replace(
    /^([^:]+:)(.*)(@.+:\d+)$/,
    (_, prefix: string, password: string, suffix: string) =>
      `${prefix}${transform(password)}${suffix}`
  )

const transformMdsPasswordsInConfig = (config: string, transform: PasswordTransformer): string => {
  try {
    const parsedConfig: unknown = JSON.parse(config)
    if (
      typeof parsedConfig !== 'object' ||
      parsedConfig === null ||
      !('mdsUrls' in parsedConfig) ||
      !Array.isArray(parsedConfig.mdsUrls)
    ) {
      return config
    }

    return JSON.stringify({
      ...parsedConfig,
      mdsUrls: parsedConfig.mdsUrls.map(mdsUrl =>
        typeof mdsUrl === 'string' ? transformMdsUrlPassword(mdsUrl, transform) : mdsUrl
      )
    })
  } catch {
    return config
  }
}

interface ExternalPrimaryStorageAction<P extends ExternalPrimaryStorageParams, R> {
  preAction(
    info: ActionInfo,
    needRecord: boolean,
    name: string,
    params: P
  ): Promise<{
    actionId?: string
    sessionId?: string
    apiId?: string
    apiRecord?: unknown
  }>
  call(params: P, info: ActionInfo, needRecord: boolean): Promise<R>
  recordSuccess(result: R, apiRecord: unknown, info: ActionInfo): Promise<unknown>
  recordFailed(error: unknown, apiRecord: unknown, info: ActionInfo): Promise<unknown>
}

export const decryptExternalPrimaryStorageRequest = <P extends ExternalPrimaryStorageParams>(
  params: P
): P => {
  if (!params.url && !params.config) {
    return params
  }

  return {
    ...params,
    ...(params.url && {
      url: params.url.replace(
        /^([^:]+:\/\/[^\s:/@]+:)([^\s@]*)(@)/,
        // Expon reads URI.getUserInfo() and then URLDecoder.decode(): protect both layers.
        (_, prefix: string, password: string, suffix: string) =>
          `${prefix}${encodeURIComponent(encodeURIComponent(Decrypt(decodeURIComponent(password))))}${suffix}`
      )
    }),
    ...(params.config && {
      config: transformMdsPasswordsInConfig(params.config, Decrypt)
    })
  }
}

const maskExternalPrimaryStorageRequest = <P extends ExternalPrimaryStorageParams>(
  params: P
): P => {
  if (!params.url && !params.config) {
    return params
  }

  return {
    ...params,
    ...(params.url && {
      url: params.url.replace(/^([^:]+:\/\/[^\s:/@]+:)([^\s@]*)(@)/, '$1*****$3')
    }),
    ...(params.config && {
      config: transformMdsPasswordsInConfig(params.config, () => '*****')
    })
  }
}

export const callExternalPrimaryStorageActionWithEncryptedRecord = async <
  P extends ExternalPrimaryStorageParams,
  R
>(
  action: ExternalPrimaryStorageAction<P, R>,
  actionName: string,
  params: P,
  info: ActionInfo
): Promise<R> => {
  const { actionId, sessionId, apiId, apiRecord } = await action.preAction(
    info,
    true,
    actionName,
    maskExternalPrimaryStorageRequest(params)
  )
  const actionInfo = {
    ...info,
    apiId,
    actionId,
    sessionId
  }

  try {
    const result = await action.call(
      decryptExternalPrimaryStorageRequest(params),
      actionInfo,
      false
    )
    await action.recordSuccess(result, apiRecord, actionInfo)
    return result
  } catch (error) {
    await action.recordFailed(error, apiRecord, actionInfo)
    throw error
  }
}
