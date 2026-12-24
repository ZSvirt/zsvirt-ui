import { Inject } from '@nestjs/common'
import { Args, Query, Resolver, ResolveField, Parent } from '@nestjs/graphql'

import { QueryAction } from '@/common/model/action-query.model'

import { SdnController, SdnControllerList } from './sdn-controller.model'
import { SdnControllerService } from './sdn-controller.service'

@Resolver(() => SdnController)
export class SdnControllerResolver {
  @Inject() sdnControllerService: SdnControllerService

  /**
   * 查询列表
   * @param queryArgs QueryAction
   */
  @Query(() => SdnControllerList)
  sdnControllerList(@Args() queryArgs: QueryAction) {
    return this.sdnControllerService.sdnControllerList(queryArgs)
  }

  @ResolveField()
  async vdsUuid(@Parent() sdnController: SdnController) {
    return await this.sdnControllerService.getVdsUuid(sdnController.uuid)
  }
}
