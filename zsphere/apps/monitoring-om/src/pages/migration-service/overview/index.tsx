import { gql, useLazyQuery } from "@apollo/client";
import {
  Tabs2 as Tabs,
  TabPane2 as TabPane,
  useSetTab,
} from "@zstack/zsphere-components";
import { useActionSubscribe } from "@zstack/zsphere-hooks";
import type { ActionTaskResult } from "@zstack/zsphere-types/graphql";
import { Modal as AntModal } from "antd";
import React, { useState, useCallback, useEffect, useRef } from "react";
import { useIntl } from "react-intl";
import { useSearchParams } from "react-router";

import { UninstallModal, UpgradeModal, UploadVddkDialog } from "../action";
import { OverviewView } from "../components";
import GatewayVmList from "../gateway-vm/list";
import { useMigrationServiceInfo } from "../hooks";
import type { UpgradeTask } from "../types";
import {
  consumeUploadVddkAction,
  shouldOpenUploadVddkDialog,
} from "../vddk/navigation";
import { useVddkUploadLifecycle } from "../vddk/upload/lifecycle-store";
import {
  isMatchingVddkActionFinish,
  isTerminalVddkUploadStatus,
} from "./vddk-upload-lifecycle";

import style from "../style.module.less";

const GET_MIGRATION_PACKAGE = gql`
  query getMigrationServicePackage {
    getMigrationServicePackage {
      uuid
      status
    }
  }
`;

interface MigrationOverviewProps {
  onPackageRefresh?: () => void;
}

const MigrationOverview: React.FC<MigrationOverviewProps> = ({
  onPackageRefresh,
}) => {
  const intl = useIntl();
  const [searchParams, setSearchParams] = useSearchParams();
  const { setTab } = useSetTab();

  const [isUpgradeModalVisible, setIsUpgradeModalVisible] = useState(false);
  const [isUninstallModalVisible, setIsUninstallModalVisible] = useState(false);
  const [isUninstallActionRunning, setIsUninstallActionRunning] =
    useState(false);
  const [isRetryUpgrade, setIsRetryUpgrade] = useState(false);
  const [isUploadVddkVisible, setIsUploadVddkVisible] = useState(false);
  const mountedRef = useRef(true);
  const statusRefreshRef = useRef<{
    revision: number;
    promise: Promise<void>;
  } | null>(null);
  const vddkUploadPhase = useVddkUploadLifecycle((state) => state.phase);
  const vddkUploadAttemptId = useVddkUploadLifecycle(
    (state) => state.attemptId,
  );
  const vddkUploadActionId = useVddkUploadLifecycle((state) => state.actionId);
  const markVddkUploadActionFinished = useVddkUploadLifecycle(
    (state) => state.markActionFinished,
  );
  const clearVddkUploadAttempt = useVddkUploadLifecycle(
    (state) => state.clearAttempt,
  );

  const {
    serviceInfo,
    upgradeTasks,
    hasRunningTask,
    loading,
    fetchFreshVddkUploadStatus,
    startUpgradePolling,
  } = useMigrationServiceInfo();
  const vddkUploadStatus = serviceInfo.vddkUploadStatus;
  const isPreparingVddk =
    vddkUploadPhase === "preparing" || vddkUploadPhase === "initializing";
  const isVddkUploadActive =
    vddkUploadPhase !== "idle" || vddkUploadStatus === "UPLOADING";
  const vddkStatusUnavailable =
    !vddkUploadStatus || vddkUploadStatus === "UNAVAILABLE";
  const vddkUploadFailed = vddkUploadPhase === "failed";
  const uploadingVddk =
    !vddkUploadFailed &&
    (isPreparingVddk || (!vddkStatusUnavailable && isVddkUploadActive));

  const refreshVddkStatus = useCallback(() => {
    const lifecycle = useVddkUploadLifecycle.getState();
    if (lifecycle.phase === "preparing" || lifecycle.phase === "initializing") {
      return Promise.resolve();
    }
    if (statusRefreshRef.current?.revision === lifecycle.revision) {
      return statusRefreshRef.current.promise;
    }
    const promise = (async () => {
      const status = await fetchFreshVddkUploadStatus();
      // The hook also rejects stale writes. Guard the store independently because a
      // different attempt may have started while this request was in flight.
      if (
        mountedRef.current &&
        lifecycle.revision === useVddkUploadLifecycle.getState().revision &&
        isTerminalVddkUploadStatus(status) &&
        lifecycle.phase !== "idle"
      ) {
        clearVddkUploadAttempt(lifecycle.attemptId, status);
      }
    })();
    statusRefreshRef.current = { revision: lifecycle.revision, promise };
    void promise.finally(() => {
      if (statusRefreshRef.current?.promise === promise) {
        statusRefreshRef.current = null;
      }
    });
    return promise;
  }, [clearVddkUploadAttempt, fetchFreshVddkUploadStatus]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [fetchPackage, { data: packageData }] = useLazyQuery(
    GET_MIGRATION_PACKAGE,
    {
      fetchPolicy: "no-cache",
      errorPolicy: "ignore",
    },
  );
  const softwarePackageUuid = packageData?.getMigrationServicePackage?.uuid;
  const softwarePackageStatus = packageData?.getMigrationServicePackage
    ?.status as string | undefined;

  // 初始加载
  useEffect(() => {
    void refreshVddkStatus();
    fetchPackage();
  }, [refreshVddkStatus, fetchPackage]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshVddkStatus();
      }
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [refreshVddkStatus]);

  // 当升级任务从 running 变为终态（failed/success）时，重新拉取 softwarePackageStatus，
  // 避免 getEffectiveUpgradeTask 因 stale 的 softwarePackageStatus 误判为仍在升级中
  const hadRunningUpgradeRef = useRef(false);
  useEffect(() => {
    const hasRunning = upgradeTasks.some((t) => t.status === "running");
    if (hadRunningUpgradeRef.current && !hasRunning) {
      fetchPackage();
    }
    hadRunningUpgradeRef.current = hasRunning;
  }, [upgradeTasks, fetchPackage]);

  // 通过 URL 参数切换 Tab（如从 VM 列表点击迁移网关虚拟机名称跳转过来）
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) {
      setTab("migration-service-tab", tab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadVddk = useCallback(() => {
    if (vddkStatusUnavailable && !isVddkUploadActive) {
      AntModal.warning({
        title: intl.formatMessage({
          id: "migration.vddk.status.unavailable.title",
          defaultMessage: "无法获取 VDDK 状态",
        }),
        content: intl.formatMessage({
          id: "migration.vddk.status.unavailable.content",
          defaultMessage: "无法获取 VDDK 安装包状态，请刷新页面后重试。",
        }),
        okText: intl.formatMessage({ id: "confirm", defaultMessage: "确定" }),
      });
      void refreshVddkStatus();
      return;
    }
    if (isVddkUploadActive) {
      AntModal.warning({
        title: intl.formatMessage({
          id: "migration.vddk.upload.running.title",
          defaultMessage: "Unable to Upload VDDK",
        }),
        content: intl.formatMessage({
          id: "migration.vddk.upload.running.content",
          defaultMessage: "A VDDK upload task is already running. Wait for it to finish and try again.",
        }),
        okText: intl.formatMessage({
          id: "confirm",
          defaultMessage: "OK",
        }),
      });
      return;
    }
    setIsUploadVddkVisible(true);
  }, [intl, isVddkUploadActive, refreshVddkStatus, vddkStatusUnavailable]);

  const handleVddkDialogVisibleChange = useCallback((visible: boolean) => {
    setIsUploadVddkVisible(visible);
  }, []);

  useEffect(() => {
    if (!shouldOpenUploadVddkDialog(searchParams)) {
      return;
    }
    if (vddkStatusUnavailable && !isVddkUploadActive) {
      return;
    }
    setTab("migration-service-tab", "overview");
    void handleUploadVddk();
    setSearchParams(consumeUploadVddkAction(searchParams), { replace: true });
  }, [
    handleUploadVddk,
    searchParams,
    setSearchParams,
    setTab,
    vddkStatusUnavailable,
    isVddkUploadActive,
  ]);

  const handleMigrationServiceActionFinish = useCallback(
    (type: string, _isCurrentWindow?: boolean, result?: ActionTaskResult) => {
      if (
        !isMatchingVddkActionFinish(type, vddkUploadActionId, result?.actionId)
      ) {
        return;
      }
      markVddkUploadActionFinished(result?.actionId);
    },
    [markVddkUploadActionFinished, vddkUploadActionId],
  );

  useActionSubscribe({
    resourceTypeList: ["MigrationService"],
    onFinish: handleMigrationServiceActionFinish,
  });

  useEffect(() => {
    if (isPreparingVddk || (!isVddkUploadActive && !vddkStatusUnavailable)) {
      return;
    }
    // Also runs immediately when local initialization completes, so the first
    // accepted status query starts after the server job has been created.
    void refreshVddkStatus();
    const pollTimer = window.setInterval(() => void refreshVddkStatus(), 5000);
    return () => window.clearInterval(pollTimer);
  }, [
    refreshVddkStatus,
    isPreparingVddk,
    isVddkUploadActive,
    vddkStatusUnavailable,
    vddkUploadAttemptId,
    vddkUploadPhase,
  ]);

  const handleUpgrade = useCallback(() => {
    if (hasRunningTask) {
      AntModal.warning({
        title: intl.formatMessage({
          id: "migration.upgrade.blocked.title",
          defaultMessage: "Cannot Upgrade Migration Service",
        }),
        content: intl.formatMessage({
          id: "migration.upgrade.blocked.content",
          defaultMessage: "A migration task is currently in progress. The migration service cannot be upgraded. Wait for the current migration task to complete and try again.",
        }),
        okText: intl.formatMessage({
          id: "confirm",
          defaultMessage: "OK",
        }),
      });
      return;
    }
    setIsRetryUpgrade(false);
    setIsUpgradeModalVisible(true);
  }, [hasRunningTask, intl]);

  const handleRetryUpgrade = useCallback((_task: UpgradeTask) => {
    setIsRetryUpgrade(true);
    setIsUpgradeModalVisible(true);
  }, []);

  const handleUninstall = useCallback(() => {
    if (isUninstallActionRunning || !softwarePackageUuid) {
      return;
    }
    setIsUninstallModalVisible(true);
  }, [isUninstallActionRunning, softwarePackageUuid]);

  const handleRefresh = useCallback(() => {
    void refreshVddkStatus();
    fetchPackage();
  }, [refreshVddkStatus, fetchPackage]);

  const handleUninstallFinish = useCallback(() => {
    setIsUninstallActionRunning(false);
    onPackageRefresh?.();
  }, [onPackageRefresh]);

  const handleUninstallActionStart = useCallback(() => {
    setIsUninstallActionRunning(true);
  }, []);

  const handleUninstallMutationRejected = useCallback(() => {
    setIsUninstallActionRunning(false);
    onPackageRefresh?.();
  }, [onPackageRefresh]);

  return (
    <>
      <Tabs
        type="line"
        className={style.tabs}
        contentId="migration-service-tab"
      >
        <TabPane
          tab={intl.formatMessage({
            id: "migration.tab.overview",
            defaultMessage: "Migration Overview",
          })}
          key="overview"
        >
          <OverviewView
            serviceInfo={serviceInfo}
            upgradeTasks={upgradeTasks}
            softwarePackageStatus={softwarePackageStatus}
            loading={loading}
            onRefresh={handleRefresh}
            onUpgrade={handleUpgrade}
            onUninstall={softwarePackageUuid ? handleUninstall : undefined}
            uninstallLoading={isUninstallActionRunning}
            onRetryUpgrade={handleRetryUpgrade}
            onUploadVddk={handleUploadVddk}
            uploadVddkDisabled={isVddkUploadActive || vddkStatusUnavailable}
            uploadingVddk={uploadingVddk}
            vddkUploadFailed={vddkUploadFailed}
          />
        </TabPane>
        <TabPane
          tab={intl.formatMessage({
            id: "migration.tab.service",
            defaultMessage: "Service Management",
          })}
          key="service"
        >
          <GatewayVmList view="main" />
        </TabPane>
      </Tabs>

      {isUpgradeModalVisible && (
        <UpgradeModal
          visible={isUpgradeModalVisible}
          setVisible={setIsUpgradeModalVisible}
          serviceVersion={serviceInfo?.version}
          onActionStartPolling={startUpgradePolling}
          isRetry={isRetryUpgrade}
          softwarePackageUuid={softwarePackageUuid}
          softwarePackageStatus={softwarePackageStatus}
        />
      )}
      {isUninstallModalVisible && softwarePackageUuid && (
        <UninstallModal
          visible={isUninstallModalVisible}
          setVisible={setIsUninstallModalVisible}
          softwarePackageUuid={softwarePackageUuid}
          onActionStart={handleUninstallActionStart}
          onMutationRejected={handleUninstallMutationRejected}
          onFinish={handleUninstallFinish}
        />
      )}
      {isUploadVddkVisible && (
        <UploadVddkDialog
          visible={isUploadVddkVisible}
          setVisible={handleVddkDialogVisibleChange}
        />
      )}
    </>
  );
};

export default MigrationOverview;
