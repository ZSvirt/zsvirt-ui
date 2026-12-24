import { Inject, Injectable } from '@nestjs/common'

import { ZQLService } from '@/api/zstack/base/zql-query'
import { GetPlatformServiceVmInstancesAction } from '@/api/zstack/GetPlatformServiceVmInstancesAction'
import ZQL, { ZOp } from '@/common/zql/index'
import type { ZqlObject } from '@/common/zql/zqlBuilder'

import {
  buildNameMap,
  createEmptyVmResourceNameMaps,
  getPrimaryStorageUuid,
  getRecord,
  getRecordArray,
  getString,
  isRecord,
  normalizeVmInstances,
  pickPrimaryNic,
  type VmResourceNameMaps,
  uniqueStrings
} from '../platform-service.mapper'
import { PlatformServiceVmInstance } from '../platform-service.model'

interface ResourceNameQuery {
  key: keyof VmResourceNameMaps
  tableName: string
  uuids: string[]
}

@Injectable()
export class PlatformServiceVmInstanceQueryService {
  @Inject() private readonly getVmInstancesAction: GetPlatformServiceVmInstancesAction
  @Inject() private readonly zqlService: ZQLService

  async getVmInstances(instanceUuid: string): Promise<PlatformServiceVmInstance[]> {
    try {
      const result = await this.getVmInstancesAction.call({ uuid: instanceUuid })
      const resourceNames = await this.getVmResourceNameMaps(result.inventories)
      return normalizeVmInstances(result.inventories, resourceNames)
    } catch {
      return []
    }
  }

  private async getVmResourceNameMaps(inventories: unknown[] = []): Promise<VmResourceNameMaps> {
    const vms = inventories.filter(isRecord)
    const primaryNics = vms.map(pickPrimaryNic)
    const resourceNames = createEmptyVmResourceNameMaps()
    const resourceNameQueries: ResourceNameQuery[] = [
      {
        key: 'zones',
        tableName: 'Zone',
        uuids: uniqueStrings(
          vms.map(vm => getString(vm, 'zoneUuid') ?? getString(getRecord(vm, 'zone'), 'uuid'))
        )
      },
      {
        key: 'clusters',
        tableName: 'Cluster',
        uuids: uniqueStrings(
          vms.map(vm => getString(vm, 'clusterUuid') ?? getString(getRecord(vm, 'cluster'), 'uuid'))
        )
      },
      {
        key: 'hosts',
        tableName: 'host',
        uuids: uniqueStrings(
          vms.map(vm => getString(vm, 'hostUuid') ?? getString(getRecord(vm, 'host'), 'uuid'))
        )
      },
      {
        key: 'primaryStorages',
        tableName: 'primaryStorage',
        uuids: uniqueStrings(vms.map(getPrimaryStorageUuid))
      },
      {
        key: 'l3Networks',
        tableName: 'L3Network',
        uuids: uniqueStrings(
          primaryNics.map(
            nic => getString(nic, 'l3NetworkUuid') ?? getString(getRecord(nic, 'l3Network'), 'uuid')
          )
        )
      }
    ]
    const queries = resourceNameQueries.filter(query => query.uuids.length)

    if (!queries.length) {
      return resourceNames
    }

    try {
      const zqlObjects: ZqlObject[] = queries.map(({ tableName, uuids }) => ({
        tableName,
        fields: ['uuid', 'name'],
        condition: {
          uuid: {
            [ZOp.in]: uuids
          }
        }
      }))
      const response = await this.zqlService.call(ZQL.multStringify(zqlObjects))
      const results = isRecord(response) ? getRecordArray(response, 'results') : []

      queries.forEach(({ key }, index) => {
        const result = results[index]
        resourceNames[key] = buildNameMap(result ? getRecordArray(result, 'inventories') : [])
      })
    } catch {
      return resourceNames
    }

    return resourceNames
  }
}
