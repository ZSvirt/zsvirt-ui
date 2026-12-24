import { Module } from '@nestjs/common'

import { ApplyMonitorTemplateToMonitorGroupService } from './apply-to-monitor-group'
@Module({
  providers: [ApplyMonitorTemplateToMonitorGroupService],
  exports: []
})
export class MonitolTemplateActionModule {}
