import { useQuery } from "@apollo/client";
import { Spin } from "@zstack/design";
import { Header } from "@zstack/zsphere-components";
import { DialogWeak, DialogWeakP1 } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import { VmInstanceState } from "@zstack/zsphere-types";
import {
  Component,
  lazy,
  memo,
  Suspense,
  useCallback,
  useMemo,
  useState,
} from "react";
import type { ComponentType, ReactNode } from "react";
import type { IntlShape } from "react-intl";
import { useIntl } from "react-intl";
import { Navigate } from "react-router";

import type { PlatformServiceCardState } from "../all-services/types";
import { PlatformServiceOverviewLayout } from "../components/platform-service-overview-layout";
import { usePlatformServiceVmConfig } from "../components/use-platform-service-vm-config";
import {
  usePlatformServiceVmConsole,
  type PlatformServiceConsoleVm,
} from "../components/use-platform-service-vm-console";
import { usePlatformServiceVmPowerRefresh } from "../components/use-platform-service-vm-power-refresh";
import { usePlatformServiceVmStart } from "../components/use-platform-service-vm-start";
import { usePlatformServiceVmStop } from "../components/use-platform-service-vm-stop";
import {
  CHECK_PLATFORM_SERVICE_HEALTH,
  GET_ZCENTER_PLATFORM_SERVICE,
  UNDEPLOY_PLATFORM_SERVICE,
} from "./queries";

interface ZCenterQueryData {
  platformService?: PlatformServiceCardState | null;
}

interface VmActionItem {
  children?: VmActionItem[];
  key?: string;
}

interface VmActionConfig {
  list?: VmActionItem[];
}

interface VmPlainListProps {
  actionConfig: VmActionConfig;
  defaultQuery: {
    conditions: Array<{ key: string; op: string; value: string[] }>;
  };
  view: string;
}

interface ZCenterVmResourceListProps {
  vmUuids: string[];
}

interface ActionMutationResult<TData> {
  data?: TData;
}

const VM_ACTION_ALLOW_LIST = new Set([
  "virtualization.powerSupply.management",
  "virtualization.start",
  "virtualization.stop",
  "virtualization.reboot",
  "virtualization.force.stop",
  "virtualization.shutdown",
  "virtualization.console",
]);

const ZCenterVmResourceList = lazy(async () => {
  const vmRemote = await import("zsv_resource_shared/vm/mf-index");
  const VmPlainList = vmRemote.VmPlainList as ComponentType<VmPlainListProps>;
  const useVmActionConfig = vmRemote.useVmActionConfig as () => VmActionConfig;

  function ZCenterVmResourceListInner({ vmUuids }: ZCenterVmResourceListProps) {
    const intl = useIntl();
    const vmActionConfig = useVmActionConfig();
    const restrictedVmActionConfig = useMemo(
      () => ({
        ...vmActionConfig,
        list: (vmActionConfig.list ?? [])
          .filter((item) => item.key && VM_ACTION_ALLOW_LIST.has(item.key))
          .map((item) => ({
            ...item,
            children: item.children?.filter(
              (child) => child.key && VM_ACTION_ALLOW_LIST.has(child.key),
            ),
          })),
      }),
      [vmActionConfig],
    );

    return (
      <div className="mt-5">
        <h3 className="mb-3 text-base font-medium text-neutral-900">
          {intl.formatMessage({
            id: "platformService.overview.deploymentVms",
            defaultMessage: "Deployment Virtual Machines",
          })}
        </h3>
        <VmPlainList
          view="sub.virtualization"
          actionConfig={restrictedVmActionConfig}
          defaultQuery={{
            conditions: [{ key: "uuid", op: "in", value: vmUuids }],
          }}
        />
      </div>
    );
  }

  return { default: ZCenterVmResourceListInner };
});

class OptionalVmResourceBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return null;
    }

    return this.props.children;
  }
}

function getUndeployOperationName(intl: IntlShape): string {
  return intl.formatMessage({
    id: "platformService.operation.undeployService",
    defaultMessage: "Undeploy Service",
  });
}

function getCheckHealthOperationName(intl: IntlShape): string {
  return intl.formatMessage({
    id: "platformService.action.checkHealth",
    defaultMessage: "Check Health",
  });
}

const ZCenterServicePage = memo(() => {
  const intl = useIntl();
  const doAction = useAction();
  const [operationService, setOperationService] =
    useState<PlatformServiceCardState | null>(null);
  const [undeployConfirmOpen, setUndeployConfirmOpen] = useState(false);
  const [shutdownConfirmOpen, setShutdownConfirmOpen] = useState(false);
  const { data, loading, refetch } = useQuery<ZCenterQueryData>(
    GET_ZCENTER_PLATFORM_SERVICE,
    {
      variables: { serviceType: "ZCenter" },
      fetchPolicy: "no-cache",
    },
  );

  const service = operationService ?? data?.platformService;
  const { consoleVm, refreshVmConfig, vmConfig, vmUuids } =
    usePlatformServiceVmConfig(service?.instanceUuid);
  const shutdownVm = useMemo<PlatformServiceConsoleVm>(
    () =>
      consoleVm ?? {
        name: service?.instanceName,
      },
    [consoleVm, service?.instanceName],
  );
  const refreshService = useCallback(
    () =>
      refetch().then((refetchResult) => {
        const nextService = refetchResult.data?.platformService;
        if (nextService) {
          setOperationService(nextService);
        }
        return nextService;
      }),
    [refetch],
  );
  const refreshPageData = useCallback(() => {
    void refreshService();
    void refreshVmConfig();
  }, [refreshService, refreshVmConfig]);
  const { displayState, startPowerRefresh } = usePlatformServiceVmPowerRefresh({
    currentState: shutdownVm.state,
    refresh: refreshPageData,
  });
  const powerVm = useMemo(
    () => ({
      ...shutdownVm,
      state: displayState,
    }),
    [displayState, shutdownVm],
  );
  const displayVmConfig = useMemo(
    () => ({
      ...vmConfig,
      state: displayState,
      uuid: vmConfig?.uuid ?? shutdownVm.uuid,
    }),
    [displayState, shutdownVm.uuid, vmConfig],
  );
  const openVmConsole = usePlatformServiceVmConsole();
  const startServiceVm = usePlatformServiceVmStart({
    onFinish: refreshPageData,
  });
  const stopServiceVm = usePlatformServiceVmStop({
    onFinish: refreshPageData,
  });
  const shutdownServiceName = intl.formatMessage({
    id: "platformService.card.zcenter.title",
    defaultMessage: "ZCenter Service",
  });

  const runUndeploy = useCallback(
    async (payload: Record<string, string | number | undefined> = {}) => {
      if (service) {
        setOperationService({ ...service, status: "undeploying" });
      }
      (await doAction({
        mutation: UNDEPLOY_PLATFORM_SERVICE,
        payload: {
          ...payload,
          serviceType: "ZCenter",
        },
        name: getUndeployOperationName(intl),
        total: 1,
        type: "PlatformService",
        forceRunCallback: true,
        listenerTimeoutMs: 2 * 60 * 60 * 1000,
        onFinish: () => {
          void refreshService();
        },
      })) as ActionMutationResult<unknown>;
    },
    [doAction, intl, refreshService, service],
  );

  const handleCheckHealth = useCallback(() => {
    if (!service?.instanceUuid) {
      return;
    }
    void doAction({
      mutation: CHECK_PLATFORM_SERVICE_HEALTH,
      payload: {
        serviceType: "ZCenter",
        instanceUuid: service.instanceUuid,
      },
      name: getCheckHealthOperationName(intl),
      total: 1,
      type: "PlatformService",
      forceRunCallback: true,
      listenerTimeoutMs: 2 * 60 * 60 * 1000,
      onFinish: () => {
        void refreshService();
      },
    });
  }, [doAction, intl, refreshService, service?.instanceUuid]);

  const handleUndeploy = useCallback(() => {
    if (!service?.instanceUuid) {
      return;
    }
    setUndeployConfirmOpen(false);
    void runUndeploy({
      instanceUuid: service.instanceUuid,
    });
  }, [runUndeploy, service?.instanceUuid]);
  const handleOpenConsole = useCallback(() => {
    openVmConsole(consoleVm);
  }, [consoleVm, openVmConsole]);
  const handleStart = useCallback(() => {
    startPowerRefresh(VmInstanceState.Running, VmInstanceState.Starting);
    startServiceVm(powerVm);
  }, [powerVm, startPowerRefresh, startServiceVm]);
  const handleShutdown = useCallback(() => {
    setShutdownConfirmOpen(true);
  }, []);
  const handleConfirmShutdown = useCallback(() => {
    setShutdownConfirmOpen(false);
    startPowerRefresh(VmInstanceState.Stopped, VmInstanceState.Stopping);
    stopServiceVm(powerVm);
  }, [powerVm, startPowerRefresh, stopServiceVm]);
  const canOpenConsole =
    Boolean(consoleVm?.uuid) && displayState === VmInstanceState.Running;
  const hasPowerVm = Boolean(powerVm.uuid);

  return (
    <div className="main-list-header-tabs-container main-list-header-tabs-detail">
      <Header.List
        className="main-list-header"
        title={intl.formatMessage({
          id: "virtualization.zcenter.service",
          defaultMessage: "ZCenter Service",
        })}
      />
      {!service && (
        <div className="flex min-h-[320px] items-center justify-center">
          <Spin
            fullscreen={false}
            spinning={loading}
            tip={intl.formatMessage({
              id: "common.loading",
              defaultMessage: "Loading",
            })}
          />
        </div>
      )}
      {service?.status === "deployed" && (
        <PlatformServiceOverviewLayout
          service={service}
          serviceType="ZCenter"
          onCheckHealth={handleCheckHealth}
          onRefresh={refreshPageData}
          onOpenConsole={canOpenConsole ? handleOpenConsole : undefined}
          onShutdown={hasPowerVm ? handleShutdown : undefined}
          onStart={hasPowerVm ? handleStart : undefined}
          onUndeploy={() => setUndeployConfirmOpen(true)}
          vmConfig={displayVmConfig}
          relatedResource={
            vmUuids.length ? (
              <OptionalVmResourceBoundary>
                <Suspense fallback={null}>
                  <ZCenterVmResourceList vmUuids={vmUuids} />
                </Suspense>
              </OptionalVmResourceBoundary>
            ) : null
          }
        />
      )}
      {service &&
        ["not-installed", "package-uploaded", "undeployed"].includes(
          service.status,
        ) && (
          <Navigate
            to="/virtualization-platform-service/all-services?service=ZCenter"
            replace
          />
        )}
      <DialogWeak
        visible={undeployConfirmOpen}
        setVisible={setUndeployConfirmOpen}
        type="warning"
        title={intl.formatMessage(
          {
            id: "platformService.undeployConfirm.title",
            defaultMessage: "Close {serviceName}",
          },
          {
            serviceName: intl.formatMessage({
              id: "platformService.card.zcenter.title",
              defaultMessage: "ZCenter Service",
            }),
          },
        )}
        description={intl.formatMessage({
          id: "platformService.undeployConfirm.description",
          defaultMessage:
            "Closing the service deletes its deployment virtual machine. The uploaded package is retained for redeployment.",
        })}
        cancelText={intl.formatMessage({
          id: "common.cancel",
          defaultMessage: "Cancel",
        })}
        confirmText={intl.formatMessage({
          id: "platformService.action.closeService",
          defaultMessage: "Close Service",
        })}
        onConfirm={handleUndeploy}
      />
      <DialogWeakP1
        visible={shutdownConfirmOpen}
        setVisible={setShutdownConfirmOpen}
        type="warning"
        title={intl.formatMessage(
          {
            id: "platformService.shutdownConfirm.title",
            defaultMessage: "Power off {serviceName}",
          },
          { serviceName: shutdownServiceName },
        )}
        description={intl.formatMessage(
          {
            id: "platformService.shutdownConfirm.description",
            defaultMessage:
              "{serviceName} will be unavailable after power-off until it is powered on again. Continue?",
          },
          { serviceName: shutdownServiceName },
        )}
        cancelText={intl.formatMessage({
          id: "common.cancel",
          defaultMessage: "Cancel",
        })}
        confirmText={intl.formatMessage({
          id: "platformService.shutdownConfirm.confirm",
          defaultMessage: "Continue",
        })}
        onConfirm={handleConfirmShutdown}
      />
    </div>
  );
});

ZCenterServicePage.displayName = "ZCenterServicePage";

export default ZCenterServicePage;
