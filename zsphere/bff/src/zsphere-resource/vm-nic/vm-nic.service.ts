import { Injectable, Inject } from '@nestjs/common'
import { uniq as _uniq } from 'lodash'

import { ZQLService } from '@/api/zstack/base/zql-query'
import { GetVmAttachableL3NetworkAction } from '@/api/zstack/GetVmAttachableL3NetworkAction'
import { GetVmNicAttachedNetworkServiceAction } from '@/api/zstack/GetVmNicAttachedNetworkServiceAction'
import { ActionService } from '@/base/action-service'
import ZQL, { ZOp, ZQLAction } from '@/common/zql/index'
import { publicL3NetworkUuidCondition } from '@/network-resource/zns-network-projection/network-visibility'
import {
  CheckMacAvailabilityParam,
  CheckVNicIpAvailabilityParam
} from '@/zsphere-resource/vm-nic/vm-nic.model'

@Injectable()
export class VmNicService extends ActionService {
  @Inject() getVmAttachableL3NetworkAction: GetVmAttachableL3NetworkAction
  @Inject()
  getVmNicAttachedNetworkServiceAction: GetVmNicAttachedNetworkServiceAction
  @Inject() zqlService: ZQLService

  async getVmAttachableL3Network(param) {
    const { inventories = [] } = await this.getVmAttachableL3NetworkAction.call(param)
    if (!inventories.length) return inventories

    const { results } = await this.zqlService.call(
      ZQL.stringify({
        tableName: 'L3Network',
        fields: ['uuid'],
        condition: {
          [ZOp.and]: [
            { uuid: { [ZOp.in]: inventories.map(({ uuid }) => uuid) } },
            { uuid: publicL3NetworkUuidCondition }
          ]
        },
        limit: inventories.length
      })
    )
    const publicUuids = new Set(results[0].inventories.map(({ uuid }) => uuid))
    return inventories.filter(({ uuid }) => publicUuids.has(uuid))
  }

  getVmNicAttachedNetworkService(params: { vmNicUuid: string }) {
    return this.getVmNicAttachedNetworkServiceAction.call(params)
  }

  async checkMacAvailability(input: CheckMacAvailabilityParam) {
    const zql = {
      action: ZQLAction.COUNT,
      tableName: 'VmNic',
      condition: {
        mac: input.mac
      }
    }
    const res = await this.zqlService.call(ZQL.stringify(zql))
    return {
      available: res?.results?.[0]?.total === 0
    }
  }

  async checkVNicIpAvailability(input: CheckVNicIpAvailabilityParam) {
    const l3Uuids = []
    let duplicateIps = []
    let zql = ''

    if (input.l3NetworkUuid && input.ipVersion && input.ip) {
      zql = ZQL.stringify({
        tableName: 'UsedIp',
        condition: {
          'l3Network.l2Network.l3Network.uuid': input.l3NetworkUuid,
          ipVersion: input.ipVersion,
          ip: input.ip
        },
        returnWith: {
          total: true
        }
      })
    }

    if (input.vmNicUuids && input.ipVersion) {
      zql = ZQL.multStringify(
        input.vmNicUuids.map(vmNicUuid => ({
          tableName: 'UsedIp',
          condition: {
            vmNicUuid: {
              [ZOp.ne]: vmNicUuid
            },
            'l3Network.l2Network.l3Network.vmNic.uuid': vmNicUuid,
            ip: {
              [ZOp.in]: {
                [ZOp.query]: {
                  tableName: 'UsedIp.ip',
                  condition: {
                    vmNicUuid: vmNicUuid
                  }
                }
              }
            }
          }
        }))
      )
    }

    const res = await this.zqlService.call(zql)

    const usedIpList = []

    res?.results?.forEach(({ inventories }) => {
      usedIpList.push(...inventories)
    })

    usedIpList.forEach(usedIp => {
      l3Uuids.push(usedIp.l3NetworkUuid)
      duplicateIps = _uniq(duplicateIps.concat(usedIp.ip))
    })

    const { results } = l3Uuids.length
      ? await this.zqlService.call(
          ZQL.stringify({
            tableName: 'PortGroup',
            condition: {
              [ZOp.and]: [
                { uuid: { [ZOp.in]: _uniq(l3Uuids) } },
                { uuid: publicL3NetworkUuidCondition }
              ]
            }
          })
        )
      : { results: [] }

    return {
      available: duplicateIps.length === 0,
      duplicateIps,
      l3Network: results[0]?.inventories ?? []
    }
  }
}
