import { Module } from '@nestjs/common'

import { WidgetAlarmInfoModule } from './widget-alarm-info/widget-alarm-info.module'
import { WidgetMonitorTopModule } from './widget-monitor-top/widget-monitor-top.module'
import { WidgetMonitorTrendModule } from './widget-monitor-trend/widget-monitor-trend.module'
import { WidgetQuotaUsageModule } from './widget-quota-usage/widget-quota-usage.module'
import { WidgetResourceStateModule } from './widget-resource-state/widget-resource-state.module'
import { WidgetUsageStatisticsModule } from './widget-usage-statistics/widget-usage-statistics.module'
import { WidgetUserInfoModule } from './widget-user-info/widget-user-info.module'

@Module({
  imports: [
    WidgetAlarmInfoModule,
    WidgetUserInfoModule,
    WidgetResourceStateModule,
    WidgetMonitorTopModule,
    WidgetUsageStatisticsModule,
    WidgetMonitorTrendModule,
    WidgetQuotaUsageModule
  ],
  providers: []
})
export class DashboardModule {}
