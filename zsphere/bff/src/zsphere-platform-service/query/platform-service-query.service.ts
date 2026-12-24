import { BadGatewayException, Inject, Injectable } from '@nestjs/common'

import { Op } from '@/api/zstack/base/query-base'
import { GetPlatformServiceInstancesAction } from '@/api/zstack/GetPlatformServiceInstancesAction'
import {
  GetZlrUninstallPrecheckAction,
  type GetZlrUninstallPrecheckResult
} from '@/api/zstack/GetZlrUninstallPrecheckAction'
import { QueryPlatformServicePackageAction } from '@/api/zstack/QueryPlatformServicePackageAction'

import {
  buildPlatformServiceCards,
  getString,
  isRecord,
  normalizeInstances,
  normalizePackages,
  requirePlatformServiceType
} from '../platform-service.mapper'
import type { PlatformServiceCard } from '../platform-service.model'

export interface PlatformServicePackageStorageContext {
  backupStorageFsid?: string
}

@Injectable()
export class PlatformServiceQueryService {
  @Inject() private readonly queryPackageAction: QueryPlatformServicePackageAction
  @Inject() private readonly getInstancesAction: GetPlatformServiceInstancesAction
  @Inject() private readonly getZlrUninstallPrecheckAction: GetZlrUninstallPrecheckAction

  async getZlrUninstallPrecheck(uuid: string): Promise<GetZlrUninstallPrecheckResult> {
    const result = await this.getZlrUninstallPrecheckAction.call({ uuid })
    if (
      typeof result?.canShutdown !== 'boolean' ||
      typeof result?.hasReplicationTasks !== 'boolean' ||
      !Number.isSafeInteger(result.replicationTaskCount) ||
      result.replicationTaskCount < 0
    ) {
      throw new BadGatewayException('Invalid ZLR uninstall precheck response')
    }
    return result
  }

  async listCards(): Promise<PlatformServiceCard[]> {
    const [packageResult, instanceResult] = await Promise.all([
      this.queryPackageAction.call({ conditions: [], sortBy: 'lastOpDate', sortDirection: 'desc' }),
      this.getInstancesAction.call({})
    ])

    return buildPlatformServiceCards({
      packages: normalizePackages(packageResult.inventories),
      instances: normalizeInstances(instanceResult.inventories)
    })
  }

  async getCard(serviceType: string): Promise<PlatformServiceCard | null> {
    const normalized = requirePlatformServiceType(serviceType)
    const cards = await this.listCards()
    return cards.find(card => card.serviceType === normalized) ?? null
  }

  async getPackageStorageContext(
    packageUuid: string
  ): Promise<PlatformServicePackageStorageContext | null> {
    const packageResult = await this.queryPackageAction.call({
      conditions: [{ key: 'uuid', op: Op.eq, value: packageUuid }],
      limit: 1
    })
    const platformPackage = packageResult.inventories?.find(
      item => isRecord(item) && getString(item, 'uuid') === packageUuid
    )

    if (!isRecord(platformPackage)) {
      return null
    }

    return {
      backupStorageFsid: getString(platformPackage, 'backupStorageFsid')
    }
  }
}
