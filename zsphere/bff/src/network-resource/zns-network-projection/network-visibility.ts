import { ZOp } from '@/common/zql'
import type { ZqlObject } from '@/common/zql/zqlBuilder'

const znsSwitchUuids = {
  [ZOp.query]: {
    tableName: 'L2VirtualSwitchNetwork',
    fields: ['uuid'],
    condition: { vSwitchType: 'ZNS' }
  }
}

const znsPortGroupUuids = {
  [ZOp.query]: {
    tableName: 'PortGroup',
    fields: ['uuid'],
    condition: { 'vSwitch.vSwitchType': 'ZNS' }
  }
}

export const publicPortGroupSwitchCondition = { [ZOp.notIn]: znsSwitchUuids }
export const znsPortGroupSwitchCondition = { [ZOp.in]: znsSwitchUuids }

export const publicL2NetworkCondition: ZqlObject['condition'] = {
  [ZOp.and]: [
    { uuid: { [ZOp.notIn]: znsSwitchUuids } },
    {
      uuid: {
        [ZOp.notIn]: {
          [ZOp.query]: {
            tableName: 'L2PortGroupNetwork',
            fields: ['uuid'],
            condition: { vSwitchUuid: znsPortGroupSwitchCondition }
          }
        }
      }
    }
  ]
}

export const publicL3NetworkUuidCondition = { [ZOp.notIn]: znsPortGroupUuids }
