import { Spin } from "@zstack/design";
import { Header } from "@zstack/zsphere-components";
import { DialogWeakP1 } from "@zstack/zsphere-design-biz";
import { VmInstanceState } from "@zstack/zsphere-types";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Navigate } from "react-router";

import { PlatformServiceOverviewLayout } from "../components/platform-service-overview-layout";
import { usePlatformServiceVmConfig } from "../components/use-platform-service-vm-config";
import {
  usePlatformServiceVmConsole,
  type PlatformServiceConsoleVm,
} from "../components/use-platform-service-vm-console";
import { usePlatformServiceVmPowerRefresh } from "../components/use-platform-service-vm-power-refresh";
import { usePlatformServiceVmStart } from "../components/use-platform-service-vm-start";
import { usePlatformServiceVmStop } from "../components/use-platform-service-vm-stop";
import { useZlrPlatformService } from "./use-zlr-platform-service";
import {
  ZlrShutdownPrecheckDialog,
  type ZlrShutdownPrecheckStage,
} from "./zlr-shutdown-precheck-dialog";
import {
  ZlrUninstallDialog,
  type ZlrUninstallStage,
} from "./zlr-uninstall-dialog";

const REDIRECT_STATUSES = ["not-installed", "package-uploaded", "undeployed"];

const DisasterRecoveryServicePage = memo(
  function DisasterRecoveryServicePage() {
    const intl = useIntl();
    const [uninstallStage, setUninstallStage] =
      useState<ZlrUninstallStage>("closed");
    const [replicationTaskCount, setReplicationTaskCount] = useState(0);
    const precheckRequestId = useRef(0);
    const [shutdownConfirmOpen, setShutdownConfirmOpen] = useState(false);
    const [shutdownPrecheckStage, setShutdownPrecheckStage] =
      useState<ZlrShutdownPrecheckStage>("closed");
    const shutdownPrecheckRequestId = useRef(0);
    const {
      service,
      loading,
      checkHealth,
      getUninstallPrecheck,
      undeployService,
      refreshService,
    } = useZlrPlatformService();
    const { consoleVm, refreshVmConfig, vmConfig } = usePlatformServiceVmConfig(
      service?.instanceUuid,
    );
    const shutdownVm = useMemo<PlatformServiceConsoleVm>(
      () =>
        consoleVm ?? {
          name: service?.instanceName,
        },
      [consoleVm, service?.instanceName],
    );
    const refreshPageData = useCallback(() => {
      void refreshService();
      void refreshVmConfig();
    }, [refreshService, refreshVmConfig]);
    const { displayState, startPowerRefresh } =
      usePlatformServiceVmPowerRefresh({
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
      id: "platformService.card.zlr.title",
      defaultMessage: "ZLR Service",
    });
    const handleOpenConsole = useCallback(() => {
      openVmConsole(consoleVm);
    }, [consoleVm, openVmConsole]);
    const handleStart = useCallback(() => {
      startPowerRefresh(VmInstanceState.Running, VmInstanceState.Starting);
      startServiceVm(powerVm);
    }, [powerVm, startPowerRefresh, startServiceVm]);
    const handleShutdown = useCallback(async () => {
      const requestId = ++shutdownPrecheckRequestId.current;
      setShutdownPrecheckStage("checking");
      try {
        const precheck = await getUninstallPrecheck();
        if (requestId !== shutdownPrecheckRequestId.current) {
          return;
        }
        if (!precheck.canShutdown) {
          setShutdownPrecheckStage("blocked");
          return;
        }
        setShutdownPrecheckStage("closed");
        setShutdownConfirmOpen(true);
      } catch (error) {
        if (requestId !== shutdownPrecheckRequestId.current) {
          return;
        }
        console.error("ZLR shutdown precheck failed", error);
        setShutdownPrecheckStage("check-failed");
      }
    }, [getUninstallPrecheck]);
    const handleCloseShutdownPrecheck = useCallback(() => {
      shutdownPrecheckRequestId.current += 1;
      setShutdownPrecheckStage("closed");
    }, []);
    const handleConfirmShutdown = useCallback(() => {
      setShutdownConfirmOpen(false);
      startPowerRefresh(VmInstanceState.Stopped, VmInstanceState.Stopping);
      stopServiceVm(powerVm);
    }, [powerVm, startPowerRefresh, stopServiceVm]);
    const handleOpenUninstall = useCallback(async () => {
      const requestId = ++precheckRequestId.current;
      setUninstallStage("checking");
      try {
        const precheck = await getUninstallPrecheck();
        if (requestId !== precheckRequestId.current) {
          return;
        }
        setReplicationTaskCount(precheck.replicationTaskCount);
        setUninstallStage(
          precheck.hasReplicationTasks || precheck.replicationTaskCount > 0
            ? "blocked"
            : "confirm",
        );
      } catch (error) {
        if (requestId !== precheckRequestId.current) {
          return;
        }
        console.error("ZLR uninstall precheck failed", error);
        setUninstallStage("check-failed");
      }
    }, [getUninstallPrecheck]);
    const handleCloseUninstall = useCallback(() => {
      precheckRequestId.current += 1;
      setUninstallStage("closed");
    }, []);
    const handleConfirmUninstall = useCallback(async () => {
      setUninstallStage("uninstalling");
      try {
        await undeployService();
        setUninstallStage("closed");
      } catch (error) {
        console.error("ZLR uninstall failed", error);
        setUninstallStage("uninstall-failed");
      }
    }, [undeployService]);
    const canOpenConsole =
      Boolean(consoleVm?.uuid) && displayState === VmInstanceState.Running;
    const hasPowerVm = Boolean(powerVm.uuid);

    return (
      <div className="main-list-header-tabs-container main-list-header-tabs-detail">
        <Header.List
          className="main-list-header"
          title={intl.formatMessage({
            id: "virtualization.disaster.recovery.service",
            defaultMessage: "容灾服务",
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
        {service && REDIRECT_STATUSES.includes(service.status) && (
          <Navigate
            to="/virtualization-platform-service/all-services?service=ZLR"
            replace
          />
        )}
        {service?.status === "deployed" && (
          <PlatformServiceOverviewLayout
            service={service}
            serviceType="ZLR"
            onCheckHealth={checkHealth}
            onRefresh={refreshPageData}
            onOpenConsole={canOpenConsole ? handleOpenConsole : undefined}
            onShutdown={hasPowerVm ? handleShutdown : undefined}
            onStart={hasPowerVm ? handleStart : undefined}
            onUndeploy={() => void handleOpenUninstall()}
            vmConfig={displayVmConfig}
          />
        )}
        <ZlrUninstallDialog
          stage={uninstallStage}
          taskCount={replicationTaskCount}
          onClose={handleCloseUninstall}
          onRetry={() => void handleOpenUninstall()}
          onConfirm={() => void handleConfirmUninstall()}
        />
        <ZlrShutdownPrecheckDialog
          stage={shutdownPrecheckStage}
          onClose={handleCloseShutdownPrecheck}
          onRetry={() => void handleShutdown()}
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
  },
);

DisasterRecoveryServicePage.displayName = "DisasterRecoveryServicePage";

export default DisasterRecoveryServicePage;
