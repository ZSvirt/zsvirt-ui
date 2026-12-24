import { Inject, Injectable } from '@nestjs/common'

import { ZQLService } from '@/api/zstack/base/zql-query'
import { QueryAction as IQueryAction } from '@/common/model/action-query.model'
import ZQL, { QueryConditionTranslator, ZQLAction } from '@/common/zql/index'
import type { ZqlObject } from '@/common/zql/zqlBuilder'
import {
  publicL2NetworkCondition,
  publicL3NetworkUuidCondition
} from '@/network-resource/zns-network-projection/network-visibility'

const networkConditions: Record<string, ZqlObject['condition']> = {
  L2Network: publicL2NetworkCondition,
  L2PortGroupNetwork: publicL2NetworkCondition,
  L2VirtualSwitchNetwork: publicL2NetworkCondition,
  L2VlanNetwork: publicL2NetworkCondition,
  L3Network: { uuid: publicL3NetworkUuidCondition },
  L3NetworkDns: { l3NetworkUuid: publicL3NetworkUuidCondition },
  L3NetworkHostRoute: { l3NetworkUuid: publicL3NetworkUuidCondition }
}

function resourceQueryCondition(params: IQueryAction): ZqlObject['condition'] {
  return QueryConditionTranslator.translate(params.conditions, networkConditions[params.type])
}

@Injectable()
export class ResourceQueryService {
  @Inject() zqlService: ZQLService

  async queryList(params: IQueryAction) {
    const nameKey =
      params?.extraConditions?.filter(it => it.key === 'nameKey')?.[0]?.value ?? 'name'
    const zqlObject = {
      tableName: params.type,
      fields: ['uuid', nameKey],
      condition: resourceQueryCondition(params),
      orderBy: params.sortBy,
      orderDirection: params.sortDirection,
      limit: params.limit,
      offset: params.start,
      returnWith: {
        total: true
      }
    }

    const zql = ZQL.stringify(zqlObject)
    const { results } = await this.zqlService.call(zql)
    const resources = results?.[0]?.inventories ?? []
    const total = results?.[0]?.total ?? 0

    return {
      list:
        nameKey === 'name'
          ? resources
          : resources?.map(resource => ({
              ...resource,
              name: resource?.[nameKey]
            })),
      total: total
    }
  }

  async countList(params: IQueryAction) {
    const zqlObject = {
      action: ZQLAction.COUNT,
      tableName: params.type,
      condition: resourceQueryCondition(params),
      returnWith: {
        total: true
      }
    }

    const zql = ZQL.stringify(zqlObject)
    const { results } = await this.zqlService.call(zql)
    const total = results?.[0]?.total ?? 0

    return {
      total: total
    }
  }
}
