import { Inject, Injectable } from '@nestjs/common'
import { GraphQLError } from 'graphql'

import { Op } from '@/api/zstack/base/query-base'
import { ZQLService } from '@/api/zstack/base/zql-query'
import { QueryL2NetworkAction } from '@/api/zstack/QueryL2NetworkAction'
import ZQL, { ZOp } from '@/common/zql'
import type { ZqlObject } from '@/common/zql/zqlBuilder'

import { znsPortGroupSwitchCondition } from './network-visibility'

// Native L2NetworkInventory type names. Switches and their L2 port groups also
// require the backend discriminator because ZNS uses those same inventory types.
const ordinaryL2Types = new Set([
  'L2NoVlanNetwork',
  'L2VlanNetwork',
  'VxlanNetwork',
  'VxlanNetworkPool',
  'HardwareVxlanNetwork',
  'HardwareVxlanNetworkPool'
])
const ordinarySwitchTypes = new Set(['LinuxBridge', 'OvsDpdk', 'MacVlan', 'OvsKernel'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function unclassifiedTarget() {
  return new GraphQLError('Unable to classify L2 mutation targets', {
    extensions: { code: 'L2_MUTATION_TARGET_UNCLASSIFIED' }
  })
}

function unavailableNetwork() {
  return new GraphQLError('Network is unavailable', {
    extensions: { code: 'NETWORK_NOT_AVAILABLE' }
  })
}

@Injectable()
export class ZnsMutationGuardService {
  @Inject() queryL2NetworkAction: QueryL2NetworkAction
  @Inject() zqlService: ZQLService

  async assertL3ProjectionsMutable(uuids: string[]): Promise<void> {
    await this.assertNoZnsTargets('PortGroup', { 'vSwitch.vSwitchType': 'ZNS' }, uuids)
  }

  async assertNoZnsSwitch(uuids: string[]): Promise<void> {
    await this.assertNoZnsTargets('L2VirtualSwitchNetwork', { vSwitchType: 'ZNS' }, uuids)
  }

  async assertL2PortGroupsMutable(uuids: string[]): Promise<void> {
    await this.assertNoZnsTargets(
      'L2PortGroupNetwork',
      { vSwitchUuid: znsPortGroupSwitchCondition },
      uuids
    )
  }

  private async assertNoZnsTargets(
    tableName: string,
    condition: ZqlObject['condition'],
    uuids: string[]
  ): Promise<void> {
    const targetUuids = uuids.filter(Boolean)
    if (!targetUuids.length) return

    const { results } = await this.zqlService.call(
      ZQL.stringify({
        tableName,
        fields: ['uuid'],
        condition: { uuid: { [ZOp.in]: targetUuids }, ...condition },
        limit: 1
      }),
      { throwOnPermissionDenied: true }
    )
    if (results[0].inventories?.length) throw unavailableNetwork()
  }

  async assertL2ProjectionsMutable(uuids: string[]): Promise<void> {
    const targetUuids = new Set(uuids.filter(Boolean))
    if (!targetUuids.size) {
      return
    }

    const response: unknown = await this.queryL2NetworkAction.call(
      {
        conditions: [{ key: 'uuid', op: Op.in, values: [...targetUuids] }],
        fields: ['uuid', 'type', 'vSwitchType']
      },
      { throwOnPermissionDenied: true },
      false
    )
    if (
      !isRecord(response) ||
      response.error ||
      response.success === false ||
      !Array.isArray(response.inventories)
    ) {
      throw new Error('Invalid QueryL2Network response')
    }

    for (const inventory of response.inventories) {
      if (
        !isRecord(inventory) ||
        typeof inventory.uuid !== 'string' ||
        !targetUuids.delete(inventory.uuid)
      ) {
        throw unclassifiedTarget()
      }

      const { type, vSwitchType } = inventory
      if (vSwitchType === 'ZNS') throw unavailableNetwork()
      const ordinary =
        type === 'virtualSwitch' || type === 'portGroup'
          ? typeof vSwitchType === 'string' && ordinarySwitchTypes.has(vSwitchType)
          : typeof type === 'string' && ordinaryL2Types.has(type)
      if (!ordinary) {
        throw unclassifiedTarget()
      }
    }

    if (targetUuids.size) {
      throw unclassifiedTarget()
    }
  }
}
