import { Alert, Button } from "@zstack/design";
import { useTime } from "@zstack/hooks";
import { Icon } from "@zstack/icon";
import type { IDraggableCardProps, ListItem } from "@zstack/zsphere-components";
import {
  DraggableCard,
  List,
  ResponsiveDndCardsLayout,
  State,
} from "@zstack/zsphere-components";
import { ProfileType, VmInstanceState } from "@zstack/zsphere-types";
import { memo, useMemo, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import type { IntlShape } from "react-intl";
import { useIntl } from "react-intl";

import type {
  PlatformServiceCardState,
  PlatformServiceHealthStatus,
  PlatformServiceType,
} from "../all-services/types";

interface PlatformServiceOverviewLayoutProps {
  service: PlatformServiceCardState;
  serviceType: PlatformServiceType;
  onCheckHealth: () => void;
  onRefresh: () => void;
  onOpenConsole?: () => void;
  onShutdown?: () => void;
  onStart?: () => void;
  onUndeploy: () => void;
  relatedResource?: ReactNode;
  showHealthCheck?: boolean;
  vmConfig?: PlatformServiceVmConfig;
}

export interface PlatformServiceVmConfig {
  dataCenter?: string | null;
  distributedPortGroup?: string | null;
  gateway?: string | null;
  ipAddress?: string | null;
  netmask?: string | null;
  runningLocation?: string | null;
  state?: string | null;
  storageLocation?: string | null;
  uuid?: string | null;
}

interface OverviewField {
  label: string;
  value: string;
  kind?: "link" | "status" | "console" | "version";
  statusType?: NonNullable<ComponentProps<typeof State>["type"]>;
  actionLabel?: string;
  onAction?: () => void;
}

interface PlatformServiceOverviewCardProps extends Omit<
  IDraggableCardProps,
  "detail" | "title"
> {
  fields: OverviewField[];
  title: string;
}

interface ServicePresentation {
  alert: string;
  serviceInfo: OverviewField[];
  configInfo: OverviewField[];
  onGoTo?: () => void;
}

const PLATFORM_SERVICE_PORT: Record<PlatformServiceType, string> = {
  ZCenter: "8100",
  ZLR: "3200",
};

function formatEmpty(value?: string | null): string {
  return value?.trim().length ? value : "-";
}

function formatHostWithPort(
  value?: string | null,
  port = PLATFORM_SERVICE_PORT.ZLR,
) {
  const host = value?.trim();
  if (!host) {
    return;
  }

  if (host.startsWith("[") || host.split(":").length > 2) {
    return `${host.startsWith("[") ? host : `[${host}]`}:${port}`;
  }

  return `${host.replace(/:\d+$/, "")}:${port}`;
}

function formatServiceUrl(value: string, serviceType: PlatformServiceType) {
  const hostWithPort = formatHostWithPort(
    value,
    PLATFORM_SERVICE_PORT[serviceType],
  );
  if (!hostWithPort) {
    return;
  }

  return /^https?:\/\//.test(hostWithPort)
    ? hostWithPort
    : `http://${hostWithPort}`;
}

function formatTimestamp(
  value: string | null | undefined,
  getServerTime: ReturnType<typeof useTime>["getServerTime"],
  fallback = "-",
): string {
  const trimmedValue = value?.trim();

  if (!trimmedValue) {
    return fallback;
  }

  const serverTime = getServerTime(trimmedValue);

  if (!serverTime.isValid()) {
    return trimmedValue.replace("T", " ").replace(/\.\d{3}Z$/, "");
  }

  return serverTime.format("YYYY-MM-DD HH:mm:ss");
}

function getConnectionStatusLabel(intl: IntlShape): string {
  return intl.formatMessage({
    id: "platformService.overview.connection.connected",
    defaultMessage: "Connected",
  });
}

function getHealthLabel(
  intl: IntlShape,
  healthStatus: PlatformServiceHealthStatus,
): string {
  switch (healthStatus) {
    case "Healthy":
      return intl.formatMessage({
        id: "platformService.health.healthy",
        defaultMessage: "Healthy",
      });
    case "Unhealthy":
      return intl.formatMessage({
        id: "platformService.health.unhealthy",
        defaultMessage: "Unhealthy",
      });
    case "Checking":
      return intl.formatMessage({
        id: "platformService.health.checking",
        defaultMessage: "Checking",
      });
    case "Unknown":
      return intl.formatMessage({
        id: "platformService.health.unknown",
        defaultMessage: "Unknown",
      });
  }
  return healthStatus;
}

function getHealthStateType(
  healthStatus: PlatformServiceHealthStatus,
): NonNullable<ComponentProps<typeof State>["type"]> {
  switch (healthStatus) {
    case "Healthy":
      return "success";
    case "Unhealthy":
      return "error";
    case "Checking":
      return "progress";
    case "Unknown":
      return "unknown";
  }
  return "unknown";
}

function getPowerStateField({
  intl,
  onShutdown,
  onStart,
  state,
}: {
  intl: IntlShape;
  onShutdown?: () => void;
  onStart?: () => void;
  state?: string | null;
}): Pick<OverviewField, "actionLabel" | "onAction" | "statusType" | "value"> {
  switch (state) {
    case VmInstanceState.Running:
      return {
        value: intl.formatMessage({
          id: "enabled",
          defaultMessage: "Enabled",
        }),
        statusType: "running",
        actionLabel: intl.formatMessage({
          id: "platformService.action.shutdown",
          defaultMessage: "Power Off",
        }),
        onAction: onShutdown,
      };
    case VmInstanceState.Stopped:
      return {
        value: intl.formatMessage({
          id: "disabled",
          defaultMessage: "Disabled",
        }),
        statusType: "stopped",
        actionLabel: intl.formatMessage({
          id: "power.on",
          defaultMessage: "Power On",
        }),
        onAction: onStart,
      };
    case VmInstanceState.Starting:
      return {
        value: intl.formatMessage({
          id: "starting",
          defaultMessage: "Starting",
        }),
        statusType: "progress",
      };
    case VmInstanceState.Stopping:
      return {
        value: intl.formatMessage({
          id: "stopping",
          defaultMessage: "Stopping",
        }),
        statusType: "progress",
      };
    default:
      return {
        value: intl.formatMessage({
          id: "unknown",
          defaultMessage: "Unknown",
        }),
        statusType: "unknown",
      };
  }
}

function buildConfigInfo({
  intl,
  onOpenConsole,
  onShutdown,
  onStart,
  service,
  serviceIpAddress,
  vmConfig,
}: {
  intl: IntlShape;
  onOpenConsole?: () => void;
  onShutdown?: () => void;
  onStart?: () => void;
  service: PlatformServiceCardState;
  serviceIpAddress?: string;
  vmConfig?: PlatformServiceVmConfig;
}): OverviewField[] {
  const vmIpAddress = formatEmpty(vmConfig?.ipAddress);
  const ipAddress =
    vmIpAddress !== "-" ? vmIpAddress : formatEmpty(serviceIpAddress);

  return [
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.enableStatus",
        defaultMessage: "Enabled Status",
      }),
      kind: "status",
      ...getPowerStateField({
        intl,
        onShutdown,
        onStart,
        state: vmConfig?.state,
      }),
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.console",
        defaultMessage: "Console",
      }),
      value: intl.formatMessage({
        id: "platformService.action.openConsole",
        defaultMessage: "Open Console",
      }),
      kind: "console",
      onAction: onOpenConsole,
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.dataCenter",
        defaultMessage: "Data Center",
      }),
      value: formatEmpty(vmConfig?.dataCenter),
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.runningLocation",
        defaultMessage: "Running Location",
      }),
      value: formatEmpty(vmConfig?.runningLocation),
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.storageLocation",
        defaultMessage: "Storage Location",
      }),
      value: formatEmpty(vmConfig?.storageLocation),
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.distributedPortGroup",
        defaultMessage: "Distributed Port Group",
      }),
      value: formatEmpty(vmConfig?.distributedPortGroup),
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.ipAddress",
        defaultMessage: "IP Address",
      }),
      value: ipAddress,
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.netmask",
        defaultMessage: "Netmask",
      }),
      value: formatEmpty(vmConfig?.netmask),
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.gateway",
        defaultMessage: "Gateway",
      }),
      value: formatEmpty(vmConfig?.gateway),
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.uuid",
        defaultMessage: "UUID",
      }),
      value: formatEmpty(vmConfig?.uuid ?? service.instanceUuid),
    },
  ];
}

function buildPresentation({
  intl,
  onOpenConsole,
  onShutdown,
  onStart,
  service,
  serviceType,
  vmConfig,
  getServerTime,
}: {
  getServerTime: ReturnType<typeof useTime>["getServerTime"];
  intl: IntlShape;
  onOpenConsole?: () => void;
  onShutdown?: () => void;
  onStart?: () => void;
  service: PlatformServiceCardState;
  serviceType: PlatformServiceType;
  vmConfig?: PlatformServiceVmConfig;
}): ServicePresentation {
  const serviceIpAddress = vmConfig?.ipAddress?.trim();
  const serviceAddressUrl = serviceIpAddress
    ? formatServiceUrl(serviceIpAddress, serviceType)
    : undefined;
  const openServiceAddress = serviceAddressUrl
    ? () => window.open(serviceAddressUrl, "_blank", "noopener,noreferrer")
    : undefined;
  const commonServiceInfo: OverviewField[] = [
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.serviceIpAddress",
        defaultMessage: "Service IP Address",
      }),
      value: formatEmpty(serviceIpAddress),
      kind: "link",
      onAction: openServiceAddress,
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.connectionStatus",
        defaultMessage: "Connection Status",
      }),
      value: getConnectionStatusLabel(intl),
      kind: "status",
      statusType: "success",
    },
    {
      label: intl.formatMessage({
        id: "platformService.overview.field.healthStatus",
        defaultMessage: "Health Status",
      }),
      value: getHealthLabel(intl, service.healthStatus),
      kind: "status",
      statusType: getHealthStateType(service.healthStatus),
    },
    {
      label: intl.formatMessage({
        id: "platformService.field.version",
        defaultMessage: "Version",
      }),
      value: formatEmpty(service.version),
      kind: "version",
    },
  ];

  const deployTime = {
    label: intl.formatMessage({
      id: "platformService.overview.field.deployTime",
      defaultMessage: "Deployment Time",
    }),
    value: formatTimestamp(service.updatedAt, getServerTime, "-"),
  };
  const configInfo = buildConfigInfo({
    intl,
    onOpenConsole,
    onShutdown,
    onStart,
    service,
    serviceIpAddress,
    vmConfig,
  });

  if (serviceType === "ZCenter") {
    return {
      alert: intl.formatMessage({
        id: "platformService.overview.zcenter.banner",
        defaultMessage:
          "The current platform is managed by the ZCenter management platform.",
      }),
      serviceInfo: [...commonServiceInfo, deployTime],
      configInfo,
      onGoTo: openServiceAddress,
    };
  }

  return {
    alert: intl.formatMessage({
      id: "platformService.overview.zlr.banner",
      defaultMessage:
        "Disaster recovery protection is configured on the current platform. You can view and configure disaster recovery plans.",
    }),
    serviceInfo: [...commonServiceInfo, deployTime],
    configInfo,
    onGoTo: openServiceAddress,
  };
}

function StatusValue({
  type = "success",
  value,
}: {
  type?: NonNullable<ComponentProps<typeof State>["type"]>;
  value: string;
}) {
  return <State prefix="dot" type={type} name={value} />;
}

function FieldValue({ field }: { field: OverviewField }): ReactNode {
  if (field.kind === "status") {
    return (
      <div className="flex min-w-0 items-center justify-between gap-4">
        <StatusValue type={field.statusType} value={field.value} />
        {field.actionLabel && (
          <Button
            className="text-theme-600 hover:text-theme-700 h-[22px] shrink-0 p-0 font-normal"
            disabled={!field.onAction}
            variant="link"
            onClick={field.onAction}
          >
            {field.actionLabel}
          </Button>
        )}
      </div>
    );
  }

  if (field.kind === "console") {
    return (
      <Button
        className="text-theme-600 hover:text-theme-700 inline-flex h-[22px] items-center gap-2 p-0 font-normal"
        disabled={!field.onAction}
        variant="link"
        onClick={field.onAction}
      >
        <Icon type="console" className="size-4" />
        {field.value}
      </Button>
    );
  }

  if (field.kind === "link") {
    return (
      <Button
        className="text-theme-600 hover:text-theme-700 h-[22px] min-w-0 truncate p-0 font-normal"
        disabled={!field.onAction}
        title={field.value}
        variant="link"
        onClick={field.onAction}
      >
        {field.value}
      </Button>
    );
  }

  if (field.kind === "version" && field.actionLabel) {
    return (
      <span className="text-neutral-900">
        {field.value}
        <span className="mx-2 text-neutral-400">|</span>
        <Button
          className="text-theme-600 hover:text-theme-700 h-[22px] p-0 font-normal"
          disabled={!field.onAction}
          variant="link"
          onClick={field.onAction}
        >
          {field.actionLabel}
        </Button>
      </span>
    );
  }

  return (
    <span
      className="block min-w-0 truncate text-neutral-900"
      title={field.value}
    >
      {field.value}
    </span>
  );
}

function buildListItems(fields: OverviewField[]): ListItem[] {
  return fields.map((field) => ({
    label: field.label,
    value: <FieldValue field={field} />,
  }));
}

function PlatformServiceOverviewCard({
  collapsed = false,
  fields,
  onCollapseChange,
  title,
}: PlatformServiceOverviewCardProps) {
  return (
    <DraggableCard
      title={title}
      isList
      collapsed={collapsed}
      onCollapseChange={onCollapseChange}
    >
      <List list={buildListItems(fields)} bordered={false} />
    </DraggableCard>
  );
}

export const PlatformServiceOverviewLayout = memo(
  function PlatformServiceOverviewLayout({
    service,
    serviceType,
    onCheckHealth,
    onRefresh,
    onOpenConsole,
    onShutdown,
    onStart,
    onUndeploy,
    relatedResource,
    showHealthCheck = false,
    vmConfig,
  }: PlatformServiceOverviewLayoutProps) {
    const intl = useIntl();
    const { getServerTime } = useTime();
    const [showBanner, setShowBanner] = useState(true);
    const presentation = useMemo(
      () =>
        buildPresentation({
          getServerTime,
          intl,
          onOpenConsole,
          onShutdown,
          onStart,
          service,
          serviceType,
          vmConfig,
        }),
      [
        getServerTime,
        intl,
        onOpenConsole,
        onShutdown,
        onStart,
        service,
        serviceType,
        vmConfig,
      ],
    );
    const dataSet = useMemo(
      () => ({
        serviceInfo: {
          resourceKey: "serviceInfo",
          x: 0,
          y: 0,
          node: (props: Omit<IDraggableCardProps, "detail">) => (
            <PlatformServiceOverviewCard
              {...props}
              title={intl.formatMessage({
                id: "platformService.overview.serviceInfo",
                defaultMessage: "Service Information",
              })}
              fields={presentation.serviceInfo}
            />
          ),
        },
        configInfo: {
          resourceKey: "configInfo",
          x: 1,
          y: 0,
          node: (props: Omit<IDraggableCardProps, "detail">) => (
            <PlatformServiceOverviewCard
              {...props}
              title={intl.formatMessage({
                id: "platformService.overview.configInfo",
                defaultMessage: "Configuration Information",
              })}
              fields={presentation.configInfo}
            />
          ),
        },
      }),
      [intl, presentation.configInfo, presentation.serviceInfo],
    );

    return (
      <div className="px-6 py-5">
        {showBanner && (
          <Alert
            className="border-info-200 mb-4 border border-solid"
            variant="info"
            closable
            onClose={() => setShowBanner(false)}
          >
            <span>
              {presentation.alert}
              <Button
                className="text-theme-600 hover:text-theme-700 ml-3 h-[22px] p-0 font-normal"
                disabled={!presentation.onGoTo}
                variant="link"
                onClick={presentation.onGoTo}
              >
                {intl.formatMessage({
                  id: "platformService.action.goTo",
                  defaultMessage: "Go",
                })}
              </Button>
            </span>
          </Alert>
        )}

        <div className="mb-2 flex items-center gap-1">
          <Button
            variant="secondary"
            icon={<Icon type="refresh" />}
            aria-label={intl.formatMessage({
              id: "refresh",
              defaultMessage: "Refresh",
            })}
            onClick={onRefresh}
          />
          {showHealthCheck && (
            <Button variant="secondary" onClick={onCheckHealth}>
              {intl.formatMessage({
                id: "platformService.action.checkHealth",
                defaultMessage: "Check Health",
              })}
            </Button>
          )}
          <Button variant="secondary" onClick={onUndeploy}>
            {intl.formatMessage({
              id: "platformService.action.closeService",
              defaultMessage: "Close Service",
            })}
          </Button>
        </div>

        <ResponsiveDndCardsLayout
          profileType={ProfileType.OverviewLayoutConfig}
          resourceType={`platform-service-${serviceType.toLowerCase()}-overview`}
          cols={2}
          dataSet={dataSet}
        />
        {relatedResource}
      </div>
    );
  },
);
