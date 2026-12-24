import {
  BadRequestException,
  Injectable,
  Inject,
  InternalServerErrorException,
  Logger,
  NotFoundException
} from '@nestjs/common'
import { assign as _assign, isEmpty as _isEmpty, reduce } from 'lodash'

import { extractAndRemoveExtraCondition, Op } from '@/api/zstack/base/query-base'
import { ZQLService } from '@/api/zstack/base/zql-query'
import { GetVolumeSnapshotGroupTreeAction } from '@/api/zstack/GetVolumeSnapshotGroupTreeAction'
import { GetVolumeSnapshotSizeAction } from '@/api/zstack/GetVolumeSnapshotSizeAction'
import { QueryVolumeSnapshotTreeAction } from '@/api/zstack/QueryVolumeSnapshotTreeAction'
import type { VolumeSnapshotGroupTreeInventory } from '@/api/zstack/types'
import {
  Condition as ICondition,
  QueryAction as IQueryAction
} from '@/common/model/action-query.model'
import ZQL, { QueryConditionTranslator, ZOp, ZQLAction } from '@/common/zql/index'
import { ZqlObject } from '@/common/zql/zqlBuilder'

import type { VmInstance } from '../../vm-instance/vm-instance.model'
import {
  mapVolumeSnapshotGroupTree,
  VolumeSnapshotGroupTreeResponseContractError
} from '../resource-snapshot.mapper'
import type { SnapshotGroupByVolumeList } from '../resource-snapshot.model'

interface SnapshotGroupCountRow {
  vmInstanceUuid: string
  count: number
}

interface SnapshotGroupVmRow {
  volumeUuid?: string
  count: number
  size: number
  vm: VmInstance
}

@Injectable()
export class ZSVResourceSnapshotQueryService {
  private readonly logger = new Logger(ZSVResourceSnapshotQueryService.name)

  @Inject() private readonly zqlService: ZQLService
  @Inject()
  private readonly getVolumeSnapshotSizeAction: GetVolumeSnapshotSizeAction
  @Inject()
  private readonly getVolumeSnapshotGroupTreeAction: GetVolumeSnapshotGroupTreeAction
  @Inject() private readonly queryTreeAction: QueryVolumeSnapshotTreeAction

  private readonly SNAPSHOT_TYPE = {
    GROUP: 'Group',
    MEMORY: 'Memory'
  }

  async getVolumeSnapshotGroupTree(vmInstanceUuid: string) {
    if (typeof vmInstanceUuid !== 'string' || vmInstanceUuid.trim().length === 0) {
      throw new BadRequestException('vmInstanceUuid must be a non-empty string')
    }

    const normalizedVmInstanceUuid = vmInstanceUuid.trim()

    try {
      const result = await this.getVolumeSnapshotGroupTreeAction.call({
        vmInstanceUuid: normalizedVmInstanceUuid
      })
      return mapVolumeSnapshotGroupTree(result.inventories)
    } catch (error) {
      if (error instanceof VolumeSnapshotGroupTreeResponseContractError) {
        this.logger.error(
          JSON.stringify({
            event: 'volumeSnapshotGroupTree.responseContractViolation',
            vmInstanceUuid: normalizedVmInstanceUuid,
            reason: error.message
          })
        )
        throw new InternalServerErrorException('Invalid volume snapshot group tree response')
      }

      throw error
    }
  }

  async queryListGroupByVolume(param: IQueryAction): Promise<SnapshotGroupByVolumeList> {
    const sortBy = param.sortBy === 'count' ? 'count' : 'size'
    const orderDirection = param.sortDirection === 'asc' ? 'asc' : 'desc'
    const { vmCondition, groupCondition, groupFilterCondition } =
      this.buildSnapshotGroupVmConditions(param.conditions ?? [])
    const groupCountQuery = this.buildSnapshotGroupCountQuery(
      groupCondition,
      sortBy,
      orderDirection,
      param
    )
    const totalQuery = this.buildSnapshotGroupVmTotalQuery(vmCondition, groupFilterCondition)
    const { results } = await this.zqlService.call(ZQL.multStringify([groupCountQuery, totalQuery]))
    const groupRows = this.parseSnapshotGroupCountRows(results?.[0]?.inventoryCounts)
    const total = results?.[1]?.total ?? 0

    if (groupRows.length === 0) {
      return { list: [], total }
    }

    const vmInstanceUuids = [...new Set(groupRows.map(row => row.vmInstanceUuid))]
    const vmByUuid = await this.querySnapshotGroupVms(vmInstanceUuids)
    const rootVolumeUuids = [
      ...new Set(
        groupRows
          .map(row => vmByUuid.get(row.vmInstanceUuid)?.rootVolumeUuid)
          .filter((uuid): uuid is string => Boolean(uuid))
      )
    ]
    const sizeByRootVolumeUuid = await this.querySnapshotGroupRootSizes(rootVolumeUuids)
    const rows = groupRows.flatMap<SnapshotGroupVmRow>(row => {
      const vm = vmByUuid.get(row.vmInstanceUuid)
      if (!vm) {
        return []
      }
      const volumeUuid = vm.rootVolumeUuid
      return [
        {
          volumeUuid,
          count: row.count,
          size: volumeUuid ? (sizeByRootVolumeUuid.get(volumeUuid) ?? 0) : 0,
          vm
        }
      ]
    })

    const sortedRows =
      sortBy === 'size'
        ? rows
            .map((row, index) => ({ row, index }))
            .sort(
              (left, right) =>
                (left.row.size - right.row.size) * (orderDirection === 'asc' ? 1 : -1) ||
                left.index - right.index
            )
            .map(item => item.row)
        : rows

    return {
      list: sortBy === 'size' ? this.pageSnapshotGroupRows(sortedRows, param) : sortedRows,
      total
    }
  }

  private buildSnapshotGroupVmConditions(conditions: ICondition[]) {
    const [groupConditions, extraMap] = extractAndRemoveExtraCondition(
      [...conditions],
      ['__search__']
    )
    const vmCondition = this.buildSnapshotGroupVmCondition(extraMap.__search__?.value)
    const groupFilterCondition = QueryConditionTranslator.translate(groupConditions)
    const groupCondition = QueryConditionTranslator.translate(groupConditions, {
      vmInstanceUuid: {
        [ZOp.in]: {
          [ZOp.query]: {
            tableName: 'vmInstance',
            fields: ['uuid'],
            condition: vmCondition
          }
        }
      }
    })

    return { vmCondition, groupCondition, groupFilterCondition }
  }

  private buildSnapshotGroupVmCondition(searchValue: unknown) {
    const conditions: Record<string, unknown>[] = [
      { hypervisorType: 'KVM' },
      {
        uuid: {
          [ZOp.notIn]: {
            [ZOp.query]: {
              tableName: 'templatedVmInstance',
              fields: ['uuid']
            }
          }
        }
      },
      {
        uuid: {
          [ZOp.notIn]: {
            [ZOp.query]: {
              tableName: 'templatedVmInstanceCache',
              fields: ['cacheVmInstanceUuid']
            }
          }
        }
      }
    ]
    if (typeof searchValue === 'string' && searchValue.length > 0) {
      conditions.push({
        [ZOp.or]: [{ name: { [ZOp.like]: searchValue } }, { uuid: searchValue }]
      })
    }
    return { [ZOp.and]: conditions }
  }

  private buildSnapshotGroupCountQuery(
    condition: ZqlObject['condition'],
    sortBy: 'count' | 'size',
    orderDirection: 'asc' | 'desc',
    param: IQueryAction
  ): ZqlObject {
    return {
      action: ZQLAction.COUNT,
      tableName: 'volumeSnapshotGroup',
      condition,
      groupBy: 'vmInstanceUuid',
      orderBy: 'groupCount',
      orderDirection,
      limit: sortBy === 'count' ? param.limit : undefined,
      offset: sortBy === 'count' ? param.start : undefined
    }
  }

  private buildSnapshotGroupVmTotalQuery(
    vmCondition: ZqlObject['condition'],
    groupFilterCondition: ZqlObject['condition']
  ): ZqlObject {
    return {
      action: ZQLAction.COUNT,
      tableName: 'vmInstance',
      condition: {
        [ZOp.and]: [
          ...(vmCondition?.[ZOp.and] ?? []),
          {
            uuid: {
              [ZOp.in]: {
                [ZOp.query]: {
                  tableName: 'volumeSnapshotGroup',
                  fields: ['vmInstanceUuid'],
                  condition: groupFilterCondition
                }
              }
            }
          }
        ]
      }
    }
  }

  private parseSnapshotGroupCountRows(inventoryCounts: unknown): SnapshotGroupCountRow[] {
    if (!Array.isArray(inventoryCounts)) {
      return []
    }
    return inventoryCounts.flatMap(item => {
      if (!Array.isArray(item)) {
        return []
      }
      const [group, count] = item as [{ vmInstanceUuid?: unknown }, unknown]
      if (typeof group?.vmInstanceUuid !== 'string' || typeof count !== 'number') {
        return []
      }
      return [{ vmInstanceUuid: group.vmInstanceUuid, count }]
    })
  }

  private async querySnapshotGroupVms(vmInstanceUuids: string[]) {
    const query: ZqlObject = {
      tableName: 'vmInstance',
      condition: {
        uuid: { [ZOp.in]: vmInstanceUuids }
      }
    }
    const { results } = await this.zqlService.call(ZQL.stringify(query))
    const inventories: VmInstance[] = results?.[0]?.inventories ?? []
    return new Map(inventories.map(vm => [vm.uuid, vm]))
  }

  private async querySnapshotGroupRootSizes(rootVolumeUuids: string[]) {
    if (rootVolumeUuids.length === 0) {
      return new Map<string, number>()
    }
    const query: ZqlObject = {
      action: ZQLAction.SUM,
      tableName: 'volumeSnapshot',
      fields: ['size'],
      sumBy: 'volumeUuid',
      condition: {
        [ZOp.and]: [
          { volumeType: 'Root' },
          { 'group.uuid': { [ZOp.not]: null } },
          { volumeUuid: { [ZOp.in]: rootVolumeUuids } }
        ]
      }
    }
    const { results } = await this.zqlService.call(ZQL.stringify(query))
    const inventories: unknown[] = results?.[0]?.inventories ?? []
    return inventories.reduce<Map<string, number>>((sizes, item) => {
      if (Array.isArray(item) && typeof item[0] === 'string' && typeof item[1] === 'number') {
        sizes.set(item[0], item[1])
      }
      return sizes
    }, new Map<string, number>())
  }

  private pageSnapshotGroupRows(rows: SnapshotGroupVmRow[], param: IQueryAction) {
    const start = param.start ?? 0
    return param.limit === undefined ? rows.slice(start) : rows.slice(start, start + param.limit)
  }

  private handleExtraConditions(baseCondition: any, extraMap: Record<string, any>) {
    let condition = baseCondition
    condition = this.handleSnapshotTypeCondition(condition, extraMap.snapshotType?.values)
    condition = this.handleMemoryCondition(condition, extraMap.memoryInFormation?.values)
    return condition
  }

  private handleSnapshotTypeCondition(condition: any, types?: string[]) {
    if (!types || types.length !== 1) {
      return condition
    }

    return types[0] === this.SNAPSHOT_TYPE.GROUP
      ? this.mergeGroupCondition(condition)
      : this.mergeNonGroupCondition(condition)
  }

  private mergeGroupCondition(condition: any) {
    const base = condition[ZOp.and] ?? []
    return {
      [ZOp.and]: [...base, { 'group.uuid': { [ZOp.not]: null } }]
    }
  }

  private mergeNonGroupCondition(condition: any) {
    return {
      [ZOp.and]: condition[ZOp.and],
      uuid: {
        [ZOp.notIn]: {
          [ZOp.query]: {
            tableName: 'volumeSnapshot',
            fields: ['uuid'],
            condition: { 'group.uuid': { [ZOp.not]: null } }
          }
        }
      }
    }
  }

  private handleMemoryCondition(condition: any, values?: string[]) {
    if (!values || values.length !== 1) {
      return condition
    }

    const isMemory = values[0] === 'true'
    const operator = isMemory ? ZOp.in : ZOp.notIn
    const memoryCondition = {
      volumeType: { [ZOp.eq]: this.SNAPSHOT_TYPE.MEMORY }
    }

    return {
      [ZOp.and]: [
        ...condition[ZOp.and],
        { 'group.uuid': { [ZOp.not]: null } },
        {
          'group.uuid': {
            [operator]: {
              [ZOp.query]: {
                tableName: 'volumeSnapshotGroupRef',
                fields: ['volumeSnapshotGroupUuid'],
                condition: memoryCondition
              }
            }
          }
        }
      ]
    }
  }
  private async getZqlCondition(params: IQueryAction) {
    const { conditions } = params
    const [, _extraConditionMap] = extractAndRemoveExtraCondition(conditions, ['memoryInFormation'])
    let zqlCondition = await this.buildZqlCondition(conditions)
    if (_extraConditionMap['memoryInFormation']) {
      const types = _extraConditionMap['memoryInFormation'].values
      if (types.length == 2) {
        zqlCondition = {
          [ZOp.and]: [
            ...zqlCondition['and'],
            {
              'group.uuid': {
                [ZOp.not]: null
              }
            }
          ]
        }
        return zqlCondition
      }
      if (types?.length && types?.[0] === 'true') {
        zqlCondition = {
          [ZOp.and]: [
            ...zqlCondition['and'],
            {
              'group.uuid': {
                [ZOp.not]: null
              }
            },
            {
              'group.uuid': {
                [ZOp.in]: {
                  [ZOp.query]: {
                    tableName: 'volumeSnapshotGroupRef',
                    fields: ['volumeSnapshotGroupUuid'],
                    condition: {
                      volumeType: {
                        [ZOp.eq]: 'Memory'
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      } else {
        zqlCondition = {
          [ZOp.and]: [
            ...zqlCondition['and'],
            {
              'group.uuid': {
                [ZOp.not]: null
              }
            },
            {
              'group.uuid': {
                [ZOp.notIn]: {
                  [ZOp.query]: {
                    tableName: 'volumeSnapshotGroupRef',
                    fields: ['volumeSnapshotGroupUuid'],
                    condition: {
                      volumeType: {
                        [ZOp.eq]: 'Memory'
                      }
                    }
                  }
                }
              }
            }
          ]
        }
      }
    }
    return zqlCondition
  }
  async queryList(param: IQueryAction) {
    const zqlCondition = await this.getZqlCondition(param)
    const zqlObject = this.buildListZqlObject(param, zqlCondition)

    const { results } = await this.zqlService.call(ZQL.stringify(zqlObject))
    return this.processListResults(results)
  }

  private buildListZqlObject(param: IQueryAction, condition: any): ZqlObject {
    return {
      tableName: 'volumeSnapshot',
      condition,
      orderBy: param.sortBy,
      orderDirection: param.sortDirection,
      limit: param.limit,
      offset: param.start,
      returnWith: { total: true }
    }
  }

  private processListResults(results: any[]) {
    return {
      list: results?.[0]?.inventories ?? [],
      total: results?.[0]?.total ?? 0
    }
  }

  async getActualSize(uuid: string) {
    const result = await this.getVolumeSnapshotSizeAction.call({ uuid })
    return result.actualSize
  }

  async queryGroupDetail(uuid: string, vmInstanceUuid?: string | null) {
    const conditions = [{ key: 'uuid', value: uuid }]
    const vmUuid = vmInstanceUuid?.trim()
    if (vmUuid) {
      conditions.push({ key: 'vmInstanceUuid', value: vmUuid })
    }

    const {
      list: [group]
    } = await this.queryGroupList({ conditions })
    if (group) {
      return group
    }

    // A VM share can authorize its snapshot tree without making the snapshot group
    // independently visible to ZQL. Read that tree with the caller's session.
    if (vmUuid) {
      const { inventories } = await this.getVolumeSnapshotGroupTreeAction.call({
        vmInstanceUuid: vmUuid
      })
      const pending = [...(inventories ?? [])]
      let node: VolumeSnapshotGroupTreeInventory | undefined

      while ((node = pending.pop())) {
        if (node.uuid === uuid && (!node.vmInstanceUuid || node.vmInstanceUuid === vmUuid)) {
          const refs = node.refs ?? []
          return {
            uuid,
            vmInstanceUuid: vmUuid,
            name: node.name,
            description: node.description,
            createDate: node.createDate,
            lastOpDate: node.lastOpDate,
            incomplete: node.incomplete,
            snapshotCount: String(refs.length),
            volumeSnapshotRefs: refs,
            totalSize: refs.reduce(
              (size, ref) => size + (ref.snapshotDeleted ? 0 : (ref.snapshot?.size ?? 0)),
              0
            )
          }
        }
        for (const child of node.children ?? []) {
          pending.push(child)
        }
      }
    }

    throw new NotFoundException('Snapshot group is unavailable')
  }

  async queryGroupList(param: IQueryAction) {
    const zqlCondition = await this.buildZqlCondition(param.conditions)
    const zqlObject = this.buildGroupListZqlObject(param, zqlCondition)

    const { results } = await this.zqlService.call(ZQL.stringify(zqlObject))
    return this.processListResults(results)
  }

  private buildGroupListZqlObject(param: IQueryAction, condition: any): ZqlObject {
    return {
      tableName: 'volumeSnapshotGroup',
      condition,
      orderBy: param.sortBy,
      orderDirection: param.sortDirection,
      limit: param.limit,
      offset: param.start,
      returnWith: { total: true }
    }
  }

  private async buildZqlCondition(conditions: ICondition[]) {
    const [remainingConditions, extraMap] = extractAndRemoveExtraCondition(conditions, [
      '__search__'
    ])
    const specialConditions = this.buildSearchCondition(extraMap.__search__?.value)
    return QueryConditionTranslator.translate(remainingConditions, specialConditions)
  }

  private buildSearchCondition(searchValue?: string) {
    if (!searchValue) {
      return []
    }

    return [
      {
        [ZOp.or]: [
          { 'volume.vmInstance.name': { [ZOp.like]: `%${searchValue}%` } },
          { 'volume.vmInstance.uuid': searchValue }
        ]
      }
    ]
  }

  async getSnapshotDeleteNeedSize(params) {
    const getNodeByUuid = (treeData: any, nodeKey: string) => {
      function treeFind(tree, func) {
        for (const data of tree) {
          if (func(data)) {
            return data
          }
          if (data.children) {
            const res = treeFind(data.children, func)
            if (res) {
              return res
            }
          }
        }
        return null
      }
      const subTree = treeFind(treeData, (e: any) => {
        if (e.inventory.uuid === nodeKey) {
          return e
        }
      })
      return subTree
    }

    const tree2list = (tree: any) => {
      const list = []
      const queue = [...tree]
      while (queue.length) {
        const node = queue.shift()
        const children = node.children
        if (children) {
          queue.push(...children)
        }
        list.push(node)
      }
      return list
    }

    const { inventories } = await this.queryTreeAction.call({
      conditions: [
        {
          key: ' volumeUuid',
          op: ZOp.eq,
          value: params.volumeUuid
        }
      ]
    })

    const snapShotTree = inventories[0].tree
    const sizeList = tree2list([getNodeByUuid([snapShotTree], params.snapShotUuid)]).map(
      t => t.inventory.size
    )
    const totalSize = reduce(
      sizeList,
      function (sum, n) {
        return sum + n
      },
      0
    )

    return {
      deleteNeedSize: totalSize
    }
  }
}
