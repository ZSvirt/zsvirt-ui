import { gql, useApolloClient, useQuery } from "@apollo/client";
import { Button, Card, CardContent, Spin } from "@zstack/design";
import { Icon } from "@zstack/icon";
import { Header, State } from "@zstack/zsphere-components";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { useIntl, type IntlShape } from "react-intl";
import { useNavigate, useSearchParams } from "react-router";

import { PlatformServiceSuccessDialog } from "./components";
import { GET_PLATFORM_SERVICES } from "./queries";
import { buildServiceCardViewModel } from "./service-card-model";
import { ServiceDeploymentDrawer } from "./service-deployment-drawer";
import {
  formatPlatformServiceBestPractice,
  formatPlatformServiceDeploymentMode,
  formatPlatformServiceDescription,
  formatPlatformServiceTitle,
  getPlatformServiceDefinition,
} from "./service-display-config";
import type {
  PlatformServiceCardActionKey,
  PlatformServiceCardState,
  PlatformServiceCardStatus,
  PlatformServiceCardViewModel,
  PlatformServiceType,
} from "./types";

interface PlatformServicesQueryData {
  platformServices?: PlatformServiceCardState[];
}

interface InfoItem {
  label: string;
  value?: string;
}

type StateType = NonNullable<ComponentProps<typeof State>["type"]>;

const PLATFORM_SERVICE_STATUS_POLL_INTERVAL_MS = 3000;
const PLATFORM_SERVICE_ACTION_POLL_GRACE_MS = 8000;
const PLATFORM_SERVICE_OVERVIEW_READY_RETRY_INTERVAL_MS = 500;
const PLATFORM_SERVICE_OVERVIEW_READY_TIMEOUT_MS = 3000;

const GET_PLATFORM_SERVICE_DEPLOYMENT_STATUS = gql`
  query getPlatformServiceDeploymentStatus {
    platformServices {
      serviceType
      status
    }
  }
`;

function formatEmpty(value?: string | null): string {
  return value?.trim().length ? value : "-";
}

function isPlatformServiceType(
  serviceType: string | null,
): serviceType is PlatformServiceType {
  return serviceType === "ZCenter";
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function findPlatformService(
  services: PlatformServiceCardState[] | null | undefined,
  serviceType: PlatformServiceType,
): PlatformServiceCardState | undefined {
  return services?.find((service) => service.serviceType === serviceType);
}

function formatActionLabel(
  actionKey: PlatformServiceCardActionKey,
  intl: IntlShape,
): string {
  switch (actionKey) {
    case "start-onboarding":
      return intl.formatMessage({
        id: "platformService.action.startOnboarding",
        defaultMessage: "去部署",
      });
    case "continue-onboarding":
      return intl.formatMessage({
        id: "platformService.action.continueOnboarding",
        defaultMessage: "继续部署",
      });
    case "open-overview":
      return intl.formatMessage({
        id: "platformService.action.openOverview",
        defaultMessage: "前往查看",
      });
    case "view-progress":
      return intl.formatMessage({
        id: "platformService.action.viewProgress",
        defaultMessage: "查看进度",
      });
  }
}

function formatStatusLabel(
  status: PlatformServiceCardStatus,
  intl: IntlShape,
): string {
  switch (status) {
    case "not-installed":
      return intl.formatMessage({
        id: "platformService.status.notInstalled",
        defaultMessage: "未部署",
      });
    case "uploading":
      return intl.formatMessage({
        id: "platformService.status.uploading",
        defaultMessage: "上传中",
      });
    case "upload-failed":
      return intl.formatMessage({
        id: "platformService.status.uploadFailed",
        defaultMessage: "上传失败",
      });
    case "package-uploaded":
      return intl.formatMessage({
        id: "platformService.status.packageUploaded",
        defaultMessage: "已上传待安装",
      });
    case "deploying":
      return intl.formatMessage({
        id: "platformService.status.deploying",
        defaultMessage: "安装中",
      });
    case "deployed":
      return intl.formatMessage({
        id: "platformService.status.deployed",
        defaultMessage: "已部署",
      });
    case "deploy-failed":
      return intl.formatMessage({
        id: "platformService.status.deployFailed",
        defaultMessage: "部署失败",
      });
    case "undeploying":
      return intl.formatMessage({
        id: "platformService.status.undeploying",
        defaultMessage: "卸载中",
      });
    case "undeployed":
      return intl.formatMessage({
        id: "platformService.status.undeployed",
        defaultMessage: "已卸载",
      });
  }
  return formatEmpty(status);
}

function getStatusStateType(status: PlatformServiceCardStatus): StateType {
  switch (status) {
    case "deployed":
      return "success";
    case "deploy-failed":
    case "upload-failed":
      return "error";
    case "uploading":
    case "deploying":
    case "undeploying":
    case "package-uploaded":
      return "progress";
    case "not-installed":
    case "undeployed":
      return "disabled";
  }
  return "unknown";
}

function isPollingStatus(status: PlatformServiceCardStatus): boolean {
  return ["uploading", "deploying", "undeploying"].includes(status);
}

function shouldAcceptServerService(
  local: PlatformServiceCardState,
  server: PlatformServiceCardState,
): boolean {
  switch (local.status) {
    case "uploading":
      return (
        ["uploading", "package-uploaded", "upload-failed"].includes(
          server.status,
        ) ||
        (server.status === "undeployed" && Boolean(server.packageUuid))
      );
    case "deploying":
      return ["deploying", "deployed", "deploy-failed"].includes(server.status);
    case "deploy-failed":
      return server.status === "deployed";
    case "undeploying":
      return [
        "undeploying",
        "undeployed",
        "package-uploaded",
        "not-installed",
      ].includes(server.status);
    default:
      return false;
  }
}

function PlatformServiceCard({
  onAction,
  service,
}: {
  onAction: (service: PlatformServiceCardViewModel) => void;
  service: PlatformServiceCardViewModel;
}) {
  const intl = useIntl();
  const definition = getPlatformServiceDefinition(service.serviceType);

  const title = formatPlatformServiceTitle(service.serviceType, intl);
  const description = formatPlatformServiceDescription(
    service.serviceType,
    intl,
  );
  const actionLabel = formatActionLabel(service.actionKey, intl);
  const statusLabel = formatStatusLabel(service.status, intl);

  const infoItems = useMemo<InfoItem[]>(
    () => [
      {
        label: intl.formatMessage({
          id: "platformService.field.deploymentMode",
          defaultMessage: "部署方式",
        }),
        value: formatPlatformServiceDeploymentMode(service.serviceType, intl),
      },
      {
        label: intl.formatMessage({
          id: "platformService.field.bestPractice",
          defaultMessage: "最佳实践",
        }),
        value: formatPlatformServiceBestPractice(service.serviceType, intl),
      },
    ],
    [intl, service.serviceType],
  );

  return (
    <Card className="bg-neutral-0 flex h-full min-h-[17.875rem] w-full overflow-hidden rounded-xs border border-solid border-neutral-300 shadow-none transition-transform hover:-translate-y-2">
      <CardContent className="flex h-full flex-1 flex-col p-4">
        <div className="relative min-h-12">
          <div className="absolute top-0 left-0 max-w-[calc(50%-2rem)] truncate text-sm leading-[22px] text-neutral-700">
            <State
              name={statusLabel}
              prefix="dot"
              type={getStatusStateType(service.status)}
            />
          </div>
          <div className="bg-theme-50 text-theme-600 mx-auto flex size-12 items-center justify-center rounded-md">
            <Icon type={definition.icon} className="size-6" />
          </div>
        </div>
        <div className="mt-3 max-w-full truncate text-center text-[1rem] leading-6 font-medium text-neutral-800">
          {title}
        </div>
        <div className="mt-3 line-clamp-3 h-15 overflow-hidden text-left text-[0.8125rem] leading-5 text-neutral-700">
          {description}
        </div>
        <div
          className="mt-4 flex flex-col gap-2 pt-4 text-[0.8125rem] leading-5 text-neutral-700"
          style={{ borderTop: "1px dashed var(--neutral-300)" }}
        >
          {infoItems.map((item) => (
            <div
              className="flex min-w-0 items-center justify-between gap-2"
              key={item.label}
            >
              <span className="shrink-0 text-neutral-600">{item.label}:</span>
              <span
                className="truncate text-right text-neutral-700"
                title={formatEmpty(item.value)}
              >
                {formatEmpty(item.value)}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-auto pt-4">
          <Button
            className="h-8 w-full justify-center rounded-xs"
            loading={service.busy && service.actionKey !== "view-progress"}
            onClick={() => onAction(service)}
          >
            {actionLabel}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function AllPlatformServicesContent({
  loading,
  onServiceAction,
  services,
}: {
  loading: boolean;
  onServiceAction: (service: PlatformServiceCardViewModel) => void;
  services: PlatformServiceCardViewModel[];
}) {
  const intl = useIntl();

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <Spin
          fullscreen={false}
          spinning
          tip={intl.formatMessage({
            id: "common.loading",
            defaultMessage: "加载中",
          })}
        />
      </div>
    );
  }

  if (!services.length) {
    return null;
  }

  return (
    <div className="grid max-w-[1120px] grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
      {services.map((service) => (
        <PlatformServiceCard
          service={service}
          key={service.serviceType}
          onAction={onServiceAction}
        />
      ))}
    </div>
  );
}

const AllPlatformServicesPage = memo(() => {
  const intl = useIntl();
  const apolloClient = useApolloClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawerServiceType, setDrawerServiceType] =
    useState<PlatformServiceType | null>(null);
  const [deploymentSuccessService, setDeploymentSuccessService] =
    useState<PlatformServiceCardState | null>(null);
  const [overviewNavigationError, setOverviewNavigationError] = useState<
    string | null
  >(null);
  const [openingOverviewServiceType, setOpeningOverviewServiceType] =
    useState<PlatformServiceType | null>(null);
  const [operationServices, setOperationServices] = useState<
    Partial<Record<PlatformServiceType, PlatformServiceCardState>>
  >({});
  const actionPollTimerRef = useRef<number | null>(null);
  const previousServiceStatusRef = useRef<
    Partial<Record<PlatformServiceType, PlatformServiceCardStatus>>
  >({});
  const pendingDeploymentServiceTypesRef = useRef<Set<PlatformServiceType>>(
    new Set(),
  );
  const [isActionPollWindowOpen, setIsActionPollWindowOpen] = useState(false);
  const {
    data,
    loading,
    refetch,
    startPolling = () => {},
    stopPolling = () => {},
  } = useQuery<PlatformServicesQueryData>(GET_PLATFORM_SERVICES, {
    fetchPolicy: "no-cache",
  });

  const writeDeploymentStatusCache = useCallback(
    (platformServices: PlatformServiceCardState[]) => {
      apolloClient.writeQuery({
        query: GET_PLATFORM_SERVICE_DEPLOYMENT_STATUS,
        data: {
          platformServices: platformServices.map((service) => ({
            __typename: "PlatformServiceCard",
            serviceType: service.serviceType,
            status: service.status,
          })),
        },
      });
    },
    [apolloClient],
  );

  const waitForServiceOverviewReady = useCallback(
    async (
      serviceType: PlatformServiceType,
    ): Promise<PlatformServiceCardState | null> => {
      const startedAt = Date.now();

      while (
        Date.now() - startedAt <=
        PLATFORM_SERVICE_OVERVIEW_READY_TIMEOUT_MS
      ) {
        const result = await refetch();
        const platformServices = result.data?.platformServices ?? [];
        writeDeploymentStatusCache(platformServices);
        const service = findPlatformService(platformServices, serviceType);

        if (service?.status === "deployed") {
          return service;
        }

        await delay(PLATFORM_SERVICE_OVERVIEW_READY_RETRY_INTERVAL_MS);
      }

      return null;
    },
    [refetch, writeDeploymentStatusCache],
  );

  const startActionPolling = useCallback(() => {
    if (actionPollTimerRef.current !== null) {
      window.clearTimeout(actionPollTimerRef.current);
    }
    setIsActionPollWindowOpen(true);
    actionPollTimerRef.current = window.setTimeout(() => {
      setIsActionPollWindowOpen(false);
      actionPollTimerRef.current = null;
    }, PLATFORM_SERVICE_ACTION_POLL_GRACE_MS);
    Promise.resolve(refetch()).catch(() => {
      /* keep the current UI state during transient polling errors */
    });
  }, [refetch]);

  const handleDeploymentSuccess = useCallback(
    (service: PlatformServiceCardState) => {
      setOverviewNavigationError(null);
      setDeploymentSuccessService(service);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (actionPollTimerRef.current !== null) {
        window.clearTimeout(actionPollTimerRef.current);
        actionPollTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const serverServices = data?.platformServices;
    if (!serverServices?.length) {
      return;
    }

    setOperationServices((current) => {
      let changed = false;
      const next = { ...current };

      serverServices.forEach((serverService) => {
        const localService = current[serverService.serviceType];
        if (
          !localService ||
          !shouldAcceptServerService(localService, serverService)
        ) {
          return;
        }

        next[serverService.serviceType] = {
          ...localService,
          ...serverService,
        };
        changed = true;
      });

      return changed ? next : current;
    });
  }, [data?.platformServices]);

  const rawServices = useMemo(
    () =>
      (data?.platformServices ?? [])
        .filter((service) => isPlatformServiceType(service.serviceType))
        .map((service) => operationServices[service.serviceType] ?? service),
    [data?.platformServices, operationServices],
  );
  const services = useMemo(
    () => rawServices.map(buildServiceCardViewModel),
    [rawServices],
  );
  const shouldPollPlatformServices =
    rawServices.some((service) => isPollingStatus(service.status)) ||
    isActionPollWindowOpen;
  const drawerService = drawerServiceType
    ? rawServices.find((service) => service.serviceType === drawerServiceType)
    : null;

  useEffect(() => {
    const previousStatuses = previousServiceStatusRef.current;
    rawServices.forEach((service) => {
      const previousStatus = previousStatuses[service.serviceType];
      if (
        previousStatus === "deploying" &&
        service.status === "deployed" &&
        pendingDeploymentServiceTypesRef.current.has(service.serviceType)
      ) {
        pendingDeploymentServiceTypesRef.current.delete(service.serviceType);
        handleDeploymentSuccess(service);
        if (drawerServiceType === service.serviceType) {
          setDrawerServiceType(null);
        }
      }
      if (service.status === "deploy-failed") {
        pendingDeploymentServiceTypesRef.current.delete(service.serviceType);
      }
      previousStatuses[service.serviceType] = service.status;
    });
  }, [drawerServiceType, handleDeploymentSuccess, rawServices]);

  useEffect(() => {
    if (!shouldPollPlatformServices) {
      return;
    }

    startPolling(PLATFORM_SERVICE_STATUS_POLL_INTERVAL_MS);
    return () => {
      stopPolling();
    };
  }, [shouldPollPlatformServices, startPolling, stopPolling]);

  useEffect(() => {
    const requestedServiceType = searchParams.get("service");
    if (!isPlatformServiceType(requestedServiceType)) {
      return;
    }

    const matchedService = rawServices.find(
      (service) => service.serviceType === requestedServiceType,
    );
    if (!matchedService) {
      return;
    }

    if (matchedService.status === "deployed") {
      const nextSearchParams = new URLSearchParams(searchParams);
      nextSearchParams.delete("service");
      setSearchParams(nextSearchParams, { replace: true });
      navigate(matchedService.overviewPath, { replace: true });
      return;
    }

    setDrawerServiceType(requestedServiceType);

    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.delete("service");
    setSearchParams(nextSearchParams, { replace: true });
  }, [navigate, rawServices, searchParams, setSearchParams]);

  useEffect(() => {
    if (drawerServiceType && drawerService?.status === "deployed") {
      handleDeploymentSuccess(drawerService);
      setDrawerServiceType(null);
    }
  }, [drawerService, drawerServiceType, handleDeploymentSuccess]);

  const handleServiceAction = (service: PlatformServiceCardViewModel) => {
    if (service.status === "deployed") {
      navigate(service.overviewPath);
      return;
    }

    setDrawerServiceType(service.serviceType);
  };

  const handleServiceChange = (service: PlatformServiceCardState) => {
    if (service.status === "deploying") {
      pendingDeploymentServiceTypesRef.current.add(service.serviceType);
    } else if (service.status === "deploy-failed") {
      pendingDeploymentServiceTypesRef.current.delete(service.serviceType);
    }
    setOperationServices((current) => ({
      ...current,
      [service.serviceType]: service,
    }));
  };

  const handleCancelDeploymentSuccess = useCallback(() => {
    setOverviewNavigationError(null);
    setDeploymentSuccessService(null);
  }, []);

  const handleOpenDeploymentOverview = useCallback(async () => {
    const deployedService = deploymentSuccessService;
    if (!deployedService || openingOverviewServiceType) {
      return;
    }

    setOverviewNavigationError(null);
    setOpeningOverviewServiceType(deployedService.serviceType);

    try {
      const readyService = await waitForServiceOverviewReady(
        deployedService.serviceType,
      );

      if (!readyService) {
        setOverviewNavigationError(
          intl.formatMessage({
            id: "platformService.deploymentDrawer.overviewNotReady",
            defaultMessage: "服务状态仍在同步，请稍后重试。",
          }),
        );
        return;
      }

      setDeploymentSuccessService(null);
      setDrawerServiceType(null);
      navigate(readyService.overviewPath || deployedService.overviewPath);
    } catch {
      setOverviewNavigationError(
        intl.formatMessage({
          id: "platformService.deploymentDrawer.overviewReadyFailed",
          defaultMessage: "服务状态同步失败，请稍后重试。",
        }),
      );
    } finally {
      setOpeningOverviewServiceType(null);
    }
  }, [
    deploymentSuccessService,
    intl,
    navigate,
    openingOverviewServiceType,
    waitForServiceOverviewReady,
  ]);

  return (
    <div className="main-list-header-tabs-container main-list-header-tabs-detail">
      <Header.List
        className="main-list-header"
        title={intl.formatMessage({
          id: "virtualization.platform.service.allServices",
          defaultMessage: "全部服务",
        })}
      />
      <div className="px-6 py-5">
        <AllPlatformServicesContent
          loading={loading}
          services={services}
          onServiceAction={handleServiceAction}
        />
      </div>
      <ServiceDeploymentDrawer
        open={!!drawerServiceType}
        service={drawerService}
        setOpen={(open) => {
          if (!open) {
            setDrawerServiceType(null);
          }
        }}
        onDeploymentSuccess={handleDeploymentSuccess}
        onRefetch={() => refetch()}
        onActionStartPolling={startActionPolling}
        onServiceChange={handleServiceChange}
      />
      {deploymentSuccessService ? (
        <PlatformServiceSuccessDialog
          open
          serviceName={formatPlatformServiceTitle(
            deploymentSuccessService.serviceType,
            intl,
          )}
          errorMessage={overviewNavigationError}
          loading={
            openingOverviewServiceType === deploymentSuccessService.serviceType
          }
          onCancel={handleCancelDeploymentSuccess}
          onOpenOverview={handleOpenDeploymentOverview}
        />
      ) : null}
    </div>
  );
});

AllPlatformServicesPage.displayName = "AllPlatformServicesPage";

export default AllPlatformServicesPage;
