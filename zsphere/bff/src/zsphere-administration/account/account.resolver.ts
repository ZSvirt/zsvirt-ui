import { Inject } from '@nestjs/common'
import { Args, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql'

import { GetAccountQuotaUsageAction } from '@/api/zstack/GetAccountQuotaUsageAction'
import { QueryTwoFactorAuthenticationAction } from '@/api/zstack/QueryTwoFactorAuthenticationAction'

import {
  AccountQuotaUsage,
  AccountResp,
  AccountVO,
  GetAccountQuotaUsageArgs,
  GetAccountQuotaUsageResp,
  QueryAccountArgs,
  TwoFactorAuthenticationResp
} from './account.model'
import { AccountQueryService } from './query'

@Resolver(() => AccountVO)
export class AccountResolver {
  @Inject()
  accountQueryService: AccountQueryService

  @Inject()
  queryTwoFactorAuthenticationAction: QueryTwoFactorAuthenticationAction

  @Query(() => AccountResp)
  async accountList(@Args() queryArgs: QueryAccountArgs) {
    return await this.accountQueryService.query(queryArgs)
  }
  @ResolveField()
  async accountQuotaInfo(@Parent() account: AccountVO) {
    return await this.accountQueryService.getAccountQuotaInfo(account.uuid)
  }

  @ResolveField()
  async volumeNum(@Parent() account: AccountVO) {
    return await this.accountQueryService.getVolumeNum(account.uuid)
  }

  @ResolveField()
  async vmNum(@Parent() account: AccountVO) {
    return await this.accountQueryService.getVmNum(account.uuid)
  }

  @ResolveField()
  async role(@Parent() account: AccountVO) {
    return await this.accountQueryService.getRole(account.uuid)
  }

  @ResolveField()
  async roleFromAccountGroup(@Parent() account: AccountVO) {
    return await this.accountQueryService.getRoleFromAccountGroup(account.uuid)
  }

  @Query(() => Number)
  async accountNum(@Args() queryArgs: QueryAccountArgs) {
    const result = await this.accountQueryService.query({
      ...queryArgs,
      count: true
    })
    return result.total
  }

  @Query(() => TwoFactorAuthenticationResp)
  async twoFactorAuthenticationList(@Args() queryArgs: QueryAccountArgs) {
    const result = await this.queryTwoFactorAuthenticationAction.call(queryArgs)
    return {
      list: result.inventories ?? [],
      total: result.total ?? 0
    }
  }
}

@Resolver(() => AccountQuotaUsage)
export class AccountQuotaUsageResolver {
  @Inject() getAccountQuotaUsageAction: GetAccountQuotaUsageAction

  @Query(() => GetAccountQuotaUsageResp)
  async getAccountQuotaUsage(@Args() queryArgs: GetAccountQuotaUsageArgs) {
    return this.getAccountQuotaUsageAction.call(queryArgs)
  }
}
