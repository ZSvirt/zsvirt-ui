import { Injectable, Logger } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'

import { ZsKv } from '@/model/zs-kv.model'

const FORCE_CUBE_KEY = 'cube.force.enabled'

@Injectable()
export class CubeConfigService {
  @InjectModel(ZsKv) private zsKv: typeof ZsKv
  private readonly logger = new Logger(CubeConfigService.name)

  async getForceCube(): Promise<boolean> {
    const row = await this.zsKv.findOne({ where: { key: FORCE_CUBE_KEY } })
    if (!row) {
      return false
    }
    if (row.value !== 'true' && row.value !== 'false') {
      throw new Error('Invalid persisted Cube configuration')
    }
    return row.value === 'true'
  }

  async setForceCube(forceCube: boolean): Promise<void> {
    await this.zsKv.upsert(
      { key: FORCE_CUBE_KEY, value: JSON.stringify(forceCube) },
      { conflictFields: ['key'] }
    )
    this.logger.log({ event: 'cube.configuration.updated', forceCube })
  }
}
