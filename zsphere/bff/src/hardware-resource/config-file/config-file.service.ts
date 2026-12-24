import { Inject, Injectable } from '@nestjs/common'

import { Op, extractAndRemoveExtraCondition } from '@/api/zstack/base/query-base'
import { ScanVmInstanceMetadataFromPrimaryStorageAction } from '@/api/zstack/ScanVmInstanceMetadataFromPrimaryStorageAction'
import type { VmMetadataScanEntry } from '@/api/zstack/types'
import { VmInstanceQueryService } from '@/zsphere-resource/vm-instance/vm-instance-query/vm-instance-query.service'

import { ConfigFile, ConfigFileList, VmMetadataRegistrationStatus } from './config-file.model'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isRegisterableVmInstanceMetadata(value: unknown): value is VmMetadataScanEntry & {
  registrationStatus:
    | VmMetadataRegistrationStatus.UNREGISTERED
    | VmMetadataRegistrationStatus.UUID_CONFLICT
} {
  if (!isRecord(value) || value.incomplete === true) {
    return false
  }

  return (
    value.registrationStatus === VmMetadataRegistrationStatus.UNREGISTERED ||
    value.registrationStatus === VmMetadataRegistrationStatus.UUID_CONFLICT
  )
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

@Injectable()
export class ConfigFileService {
  @Inject()
  vmInstanceQueryService: VmInstanceQueryService

  @Inject()
  scanVmInstanceMetadataFromPrimaryStorageAction: ScanVmInstanceMetadataFromPrimaryStorageAction

  async checkVmInstanceExists(vmInstanceUuid: string): Promise<boolean> {
    try {
      const result = await this.vmInstanceQueryService.get({
        conditions: [
          {
            key: 'uuid',
            op: Op.eq,
            value: vmInstanceUuid
          }
        ]
      })
      return (result?.list?.length ?? 0) > 0
    } catch {
      return false
    }
  }

  async configFileList(params: {
    conditions?: any[]
    limit?: number
    start?: number
    sortBy?: string
    sortDirection?: 'asc' | 'desc'
  }): Promise<ConfigFileList> {
    return await this.getConfigFileList(params)
  }

  async getConfigFileList(params: {
    conditions?: any[]
    limit?: number
    start?: number
    sortBy?: string
    sortDirection?: 'asc' | 'desc'
  }) {
    const { conditions = [], start = 0, limit } = params
    const [, extraConditionMap] = extractAndRemoveExtraCondition(conditions, [
      'PrimaryStorageUuid',
      'name',
      'path'
    ])

    const primaryStorageUuid = extraConditionMap.PrimaryStorageUuid?.value

    if (!primaryStorageUuid) {
      return { list: [], total: 0 }
    }

    const result = await this.scanVmInstanceMetadataFromPrimaryStorageAction.call({
      uuid: primaryStorageUuid
    })

    const metadataList: unknown[] = result?.vmInstanceMetadata ?? []
    const list = metadataList.reduce<ConfigFile[]>((configFiles, item) => {
      if (!isRegisterableVmInstanceMetadata(item)) {
        return configFiles
      }

      configFiles.push({
        uuid: optionalString(item.vmUuid),
        name: optionalString(item.vmName),
        path: optionalString(item.metadataPath),
        architecture: optionalString(item.architecture),
        hostUuid: optionalString(item.hostUuid),
        regenerateUuidRequired:
          item.registrationStatus === VmMetadataRegistrationStatus.UUID_CONFLICT
      })

      return configFiles
    }, [])

    // 过滤：应用搜索条件（name/path 模糊匹配）
    const extraConditions: Array<(val: ConfigFile) => boolean> = []

    if (extraConditionMap.name?.value) {
      const name = String(extraConditionMap.name.value).toLocaleLowerCase()
      extraConditions.push(val => val.name?.toLocaleLowerCase().includes(name))
    }

    if (extraConditionMap.path?.value) {
      const path = String(extraConditionMap.path.value).toLocaleLowerCase()
      extraConditions.push(val => val.path?.toLocaleLowerCase().includes(path))
    }

    const data = list.filter(val => extraConditions.every(fn => fn(val)))

    // 排序
    if (params.sortBy && params.sortDirection) {
      data.sort((a, b) => {
        const aVal = (a as any)[params.sortBy!] ?? ''
        const bVal = (b as any)[params.sortBy!] ?? ''
        const dir = params.sortDirection === 'desc' ? -1 : 1
        return aVal.localeCompare(bVal) * dir
      })
    }

    const total = data.length

    // 分页
    const pagedList = data.slice(start, limit ? start + limit : total)

    return {
      list: pagedList,
      total
    }
  }
}
