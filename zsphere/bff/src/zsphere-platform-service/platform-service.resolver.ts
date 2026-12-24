import { Inject } from '@nestjs/common'
import { Args, Query, Resolver } from '@nestjs/graphql'

import {
  PlatformServiceCard,
  PlatformServiceVmInstance
} from './platform-service.model'
import { PlatformServiceQueryService } from './query/platform-service-query.service'
import { PlatformServiceVmInstanceQueryService } from './query/platform-service-vm-instance-query.service'

@Resolver(() => PlatformServiceCard)
export class PlatformServiceResolver {
  @Inject() private readonly platformServiceQueryService: PlatformServiceQueryService

  @Query(() => [PlatformServiceCard])
  async platformServices(): Promise<PlatformServiceCard[]> {
    const cards = await this.platformServiceQueryService.listCards()
    return cards.filter(card => card.serviceType === 'ZCenter')
  }

  @Query(() => PlatformServiceCard, { nullable: true })
  async platformService(@Args('serviceType') serviceType: string): Promise<PlatformServiceCard | null> {
    if (serviceType.trim().toLowerCase() !== 'zcenter') {
      return null
    }
    return this.platformServiceQueryService.getCard(serviceType)
  }
}

@Resolver(() => PlatformServiceVmInstance)
export class PlatformServiceVmInstanceResolver {
  @Inject()
  private readonly platformServiceVmInstanceQueryService: PlatformServiceVmInstanceQueryService

  @Query(() => [PlatformServiceVmInstance])
  platformServiceVmInstances(
    @Args('instanceUuid') instanceUuid: string
  ): Promise<PlatformServiceVmInstance[]> {
    return this.platformServiceVmInstanceQueryService.getVmInstances(instanceUuid)
  }
}
