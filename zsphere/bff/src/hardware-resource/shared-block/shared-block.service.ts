import { Injectable, Inject } from '@nestjs/common'
import DataLoader from 'dataloader'
import * as _ from 'lodash'

import { AddSharedBlockToSharedBlockGroupAction } from '@/api/zstack/AddSharedBlockToSharedBlockGroupAction'
import { conditionsToObject, Op } from '@/api/zstack/base/query-base'
import { ZQLService } from '@/api/zstack/base/zql-query'
import { DiscoverStrangePrimaryStorageAction } from '@/api/zstack/DiscoverStrangePrimaryStorageAction'
import { GetSharedBlockCandidateAction } from '@/api/zstack/GetSharedBlockCandidateAction'
import { QuerySharedBlockAction } from '@/api/zstack/QuerySharedBlockAction'
import { RefreshSharedblockDeviceCapacityAction } from '@/api/zstack/RefreshSharedblockDeviceCapacityAction'
import type { SharedBlockGroupPrimaryStorageInventory } from '@/api/zstack/types'
import { ActionService } from '@/base/action-service'
import { QueryAction as IQueryAction } from '@/common/model/action-query.model'
import ZQL, { ZOp } from '@/common/zql/index'
import type { ZqlObject } from '@/common/zql/zqlBuilder'

import {
  CandidateSharedBlock as ICandidateSharedBlock,
  DiscoveredSharedBlock as IDiscoveredSharedBlock,
  SharedBlockGroupLunsResponse
} from './shared-block.model'

@Injectable()
export class SharedBlockService extends ActionService {
  @Inject() zqlService: ZQLService
  @Inject() querySharedBlockAction: QuerySharedBlockAction
  @Inject() getSharedBlockCandidateAction: GetSharedBlockCandidateAction
  @Inject()
  addSharedBlockToSharedBlockGroupAction: AddSharedBlockToSharedBlockGroupAction
  @Inject()
  refreshSharedblockDeviceCapacityAction: RefreshSharedblockDeviceCapacityAction
  @Inject()
  discoverStrangePrimaryStorageAction: DiscoverStrangePrimaryStorageAction

  private getSharedBlockCapacityDataLoader
  private getLunSourceDataLoader
  private getSourceDataLoader

  constructor() {
    super()
    this.getSharedBlockCapacityDataLoader = new DataLoader(this._getSharedBlockCapacity)
    this.getLunSourceDataLoader = new DataLoader(this._getLunSource)
    this.getSourceDataLoader = new DataLoader(this._getSource)
  }

  async sharedBlockList(params: IQueryAction) {
    const { inventories: list = [], total } = await this.querySharedBlockAction.call(params)
    return {
      total,
      list
    }
  }

  async candidateSharedBlockList(queryArg: IQueryAction) {
    const statusConditions = (queryArg.conditions ?? []).filter(
      condition => condition.key === 'managementStatus'
    )
    const statusCondition = statusConditions[0]
    if (
      statusConditions.length > 1 ||
      (statusCondition &&
        ((statusCondition.op ?? Op.eq) !== Op.eq ||
          !['managed', 'unmanaged'].includes(statusCondition.value) ||
          (statusCondition.values?.length ?? 0) > 0))
    ) {
      throw new Error('managementStatus requires a single eq condition with managed or unmanaged')
    }
    const {
      wwid: filterWwids = [],
      clusterUuid = '',
      __IscsiServerUuids__,
      __FiberChannelStorageUuids__,
      __NvmeTargetUuids__
    } = conditionsToObject(queryArg.conditions ?? []) as {
      wwid?: string[]
      clusterUuid: string
      __IscsiServerUuids__?: string | string[]
      __FiberChannelStorageUuids__?: string | string[]
      __NvmeTargetUuids__?: string | string[]
    }
    const response = await this.getSharedBlockCandidateAction.call({ clusterUuid })
    let candidates = (response.results ?? []).filter(
      (candidate: ICandidateSharedBlock) => !filterWwids.includes(candidate.wwid)
    ) as ICandidateSharedBlock[]
    if (candidates.length === 0) {
      return { list: [], total: 0 }
    }

    // Keep the existing source-entry target restrictions, independently of management status.
    const targetFilters = [
      { uuids: __IscsiServerUuids__, tableName: 'IscsiServer' },
      { uuids: __FiberChannelStorageUuids__, tableName: 'FiberChannelStorage' },
      { uuids: __NvmeTargetUuids__, tableName: 'NvmeTarget' }
    ]
    for (const { uuids, tableName } of targetFilters) {
      if (!uuids) continue
      const [targets] = await this.querySanInventories<{
        iscsiTargets?: { iqn?: string }[]
        wwnn?: string
        nqn?: string
      }>([
        {
          tableName,
          condition: { uuid: { [ZOp.in]: _.compact(_.flatten([uuids])) } }
        }
      ])
      const identifiers = new Set(
        targets
          .flatMap(target =>
            tableName === 'IscsiServer'
              ? (target.iscsiTargets ?? []).map(item => item.iqn)
              : [tableName === 'FiberChannelStorage' ? target.wwnn : target.nqn]
          )
          .filter(Boolean)
      )
      candidates = candidates.filter(candidate => identifiers.has(candidate.targetIdentifier))
    }
    if (candidates.length === 0) {
      return { list: [], total: 0 }
    }

    const managedByWwid = new Map<string, string>()
    const disabledWwids = new Set<string>()
    const lunTypes = [
      { tableName: 'IscsiLun', targetField: 'iscsiTargetUuid', targetTable: 'IscsiTarget' },
      {
        tableName: 'FiberChannelLun',
        targetField: 'fiberChannelStorageUuid',
        targetTable: 'FiberChannelStorage'
      },
      { tableName: 'NvmeLun', targetField: 'nvmeTargetUuid', targetTable: 'NvmeTarget' }
    ]
    // ZQL uses a GET URL; follow the domain's 50-WWID batching to bound encoded query size.
    // Do not set a result limit: every matching inventory, including Disabled, is required.
    for (const wwids of _.chunk(_.uniq(candidates.map(candidate => candidate.wwid)), 50)) {
      const inventories = await this.querySanInventories<{
        uuid: string
        wwid: string
        state?: string
      }>(
        lunTypes.map(({ tableName, targetField, targetTable }) => ({
          tableName,
          fields: ['uuid', 'wwid', 'state'],
          condition: {
            wwid: { [ZOp.in]: wwids },
            [targetField]: {
              [ZOp.in]: { [ZOp.query]: { tableName: targetTable, fields: ['uuid'] } }
            }
          }
        }))
      )
      for (const luns of inventories) {
        for (const lun of luns) {
          managedByWwid.set(lun.wwid, lun.uuid)
          // Do not filter state in ZQL: a disabled managed device must never become unmanaged.
          if (lun.state === 'Disabled') disabledWwids.add(lun.wwid)
        }
      }
    }

    const classified = candidates
      .filter(candidate => !disabledWwids.has(candidate.wwid))
      .map(candidate => ({
        ...candidate,
        uuid: candidate.wwid,
        name: candidate.wwid,
        managementStatus: managedByWwid.has(candidate.wwid)
          ? ('managed' as const)
          : ('unmanaged' as const),
        managedLunUuid: managedByWwid.get(candidate.wwid) ?? null
      }))
      .filter(candidate => !statusCondition || candidate.managementStatus === statusCondition.value)
    const start = queryArg.start ?? 0
    return {
      list: classified.slice(start, queryArg.limit == null ? undefined : start + queryArg.limit),
      total: classified.length
    }
  }

  private async querySanInventories<T>(queries: ZqlObject[]): Promise<T[][]> {
    const { results } = await this.zqlService.call(ZQL.multStringify(queries))
    if (
      !Array.isArray(results) ||
      results.length !== queries.length ||
      results.some(result => !Array.isArray(result?.inventories))
    ) {
      throw new Error('SAN inventory query returned an incomplete response')
    }
    return results.map(result => result.inventories)
  }

  /**
   * GetSharedBlockGroupLuns 实现
   *
   * 对应后端 APIDiscoverStrangePrimaryStorageMsg：
   * - 入参：clusterUuid（String）
   * - 返回：List<PrimaryStorageInventory> inventories（含 sharedBlocks）
   *
   * 底层调用 DiscoverStrangePrimaryStorageAction
   */
  async getSharedBlockGroupLuns(clusterUuid: string): Promise<SharedBlockGroupLunsResponse> {
    const resp = await this.discoverStrangePrimaryStorageAction.call({
      clusterUuid
    })

    const inventories: SharedBlockGroupPrimaryStorageInventory[] = []
    for (const inv of resp.inventories || []) {
      const diskUuids: string[] = _.map(inv.sharedBlocks || [], 'diskUuid')
      if (diskUuids.some(uuid => typeof uuid !== 'string' || !uuid.trim())) {
        throw new Error('Discovered SharedBlock storage contains an invalid disk UUID')
      }
      if (diskUuids.length > 0) {
        // 卸载集群不会删除磁盘归属；按 WWID 判重，保留同 VG UUID 的克隆磁盘。
        const { total } = await this.querySharedBlockAction.call({
          count: true,
          conditions: [{ key: 'diskUuid', op: Op.in, values: diskUuids }]
        })
        if (typeof total !== 'number' || !Number.isInteger(total) || total < 0) {
          throw new Error('SharedBlock ownership query returned an invalid count')
        }
        if (total > 0) {
          continue
        }
      }
      inventories.push(inv)
    }
    const resetVgUuidRequiredUuids = _.filter(resp.resetVgUuidRequiredUuids, _.isString)
    const diskUuids = _.uniq(
      _.compact(_.flatMap(inventories, inv => _.map(inv.sharedBlocks || [], 'diskUuid')))
    )
    const sources = diskUuids.length > 0 ? await this._getLunSource(diskUuids) : []
    const sourceByDiskUuid = _.zipObject(diskUuids, sources)
    const lunInfos = inventories.map((inv: any) => ({
      vgUuid: inv.uuid,
      sharedBlocks: (inv.sharedBlocks || []).map((block: IDiscoveredSharedBlock) => ({
        ...block,
        source: _.get(sourceByDiskUuid, block.diskUuid, null)
      })),
      status: inv.status
    }))

    return { lunInfos, resetVgUuidRequiredUuids }
  }

  getSource(wwid: string) {
    return this.getSourceDataLoader.load(wwid)
  }

  _getSource = async (wwids: string[]) => {
    const lunZql = [
      {
        tableName: 'ScsiLun',
        fields: ['wwid', 'source'],
        condition: {
          wwid: {
            [ZOp.in]: wwids
          }
        }
      },
      {
        tableName: 'NvmeLun',
        fields: ['wwid', 'source'],
        condition: {
          wwid: {
            [ZOp.in]: wwids
          }
        }
      }
    ]

    const zql = ZQL.multStringify(lunZql)
    const { results } = await this.zqlService.call(zql)
    const scsiLuns = _.get(results, ['0', 'inventories'], [])
    const numeLuns = _.get(results, ['1', 'inventories'], [])

    const wwidSourceMap = {}

    for (const scsiLun of scsiLuns) {
      wwidSourceMap[scsiLun.wwid] = scsiLun?.source
    }
    for (const numeLun of numeLuns) {
      wwidSourceMap[numeLun.wwid] = numeLun?.source
    }

    return wwids.map(wwid => _.get(wwidSourceMap, wwid, null))
  }

  getLunSource(uuid) {
    return this.getLunSourceDataLoader.load(uuid)
  }

  _getLunSource = async (diskUuids: string[]) => {
    // 本来都是继承的ScsiLun，但是由于后端API查询不到，所以用了两个zql查询
    const lunZql = [
      {
        tableName: 'ScsiLun',
        fields: ['source', 'wwid'],
        condition: {
          wwid: {
            [ZOp.in]: _.uniq(diskUuids)
          }
        }
      },
      {
        tableName: 'NvmeLun',
        fields: ['source', 'wwid'],
        condition: {
          wwid: {
            [ZOp.in]: _.uniq(diskUuids)
          }
        }
      }
    ]

    const zql = ZQL.multStringify(lunZql)
    const { results } = await this.zqlService.call(zql)
    const scsiLuninventories = _.get(results, ['0', 'inventories'], [])
    const nvmeLuninventories = _.get(results, ['1', 'inventories'], [])

    const lunMap = {}

    // 没有用lodash 的 set，因为存在这种情况： "wwid": "uuid.d96e4583-3479-4cb1-9ccb-e6ca3cb7f3a1"
    _.forEach(scsiLuninventories || [], it => {
      lunMap[it?.wwid] = it?.source
    })

    _.forEach(nvmeLuninventories || [], it => {
      lunMap[it?.wwid] = it?.source
    })

    return diskUuids.map(diskUuid => _.get(lunMap, diskUuid, null))
  }

  getSharedBlockCapacity(uuid) {
    return this.getSharedBlockCapacityDataLoader.load(uuid)
  }

  _getSharedBlockCapacity = async (uuids: string[]) => {
    const policyZql = {
      tableName: 'SharedBlockCapacity',
      fields: ['uuid', 'availableCapacity', 'totalCapacity'],
      condition: {
        uuid: {
          [ZOp.in]: uuids
        }
      }
    }

    const zql = ZQL.stringify(policyZql)
    const { results } = await this.zqlService.call(zql)

    const policyMap = _.reduce(
      _.get(results, ['0', 'inventories']),
      (obj, it) => {
        obj[it.uuid] = it
        return obj
      },
      {}
    )

    return uuids.map(uuid => _.get(policyMap, uuid, null))
  }
}

export interface GetSharedBlockCandidateActionParam {
  clusterUuid: string
}

export interface RefreshSharedblockDeviceCapacityActionParam {
  uuid?: string
  sharedBlockGroupUuid: string
}

export interface AddSharedBlockToSharedBlockGroupActionParam {
  uuid: string
  diskUuid: string
}
