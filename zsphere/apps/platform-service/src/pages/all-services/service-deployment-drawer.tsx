import { Button, Drawer, DrawerHeader } from "@zstack/design";
import { DialogWeak, DialogWeakP1 } from "@zstack/zsphere-design-biz";
import { useAction, useUploadPackage } from "@zstack/zsphere-hooks";
import { getLocaleFromStorage } from "@zstack/zsphere-utils";
import { memo, useCallback, useEffect, useState } from "react";
import { useIntl, type IntlShape } from "react-intl";

import {
  DeployStepPanel,
  PlatformServiceDeployDialog,
  PlatformServicePackageUploadDialog,
  UploadStepPanel,
} from "./components";
import {
  type DeployServiceFormValues,
  getHostClusterUuid,
  getNonEmptyText,
  type UploadPackageFormValues,
} from "./deployment-schema";
import {
  getActionInventoryPlatformService,
  type ActionMutationResult,
  type DeploymentStep,
  getCurrentStep,
  getMutationErrorMessage,
  getOperationName,
  getRefetchedPlatformService,
  isBusy,
  type PlatformServiceOperation,
} from "./deployment-state";
import {
  DELETE_PLATFORM_SERVICE_PACKAGE,
  DEPLOY_PLATFORM_SERVICE,
  UNDEPLOY_PLATFORM_SERVICE,
  UPLOAD_PLATFORM_SERVICE_PACKAGE,
} from "./queries";
import { formatPlatformServiceTitle } from "./service-display-config";
import type { PlatformServiceCardState } from "./types";

const GIB = 1024 ** 3;
const PLATFORM_SERVICE_ACTION_LISTENER_TIMEOUT_MS = 2 * 60 * 60 * 1000;
const PLATFORM_SERVICE_ALLOCATOR_STRATEGY =
  "LeastVmPreferredHostAllocatorStrategy";

function getPlatformServiceDeployLanguage(fallbackLocale: string): string {
  const locale = getLocaleFromStorage(fallbackLocale);
  return ["en-US", "en_US"].includes(locale) ? "en_US" : "zh_CN";
}

function shouldAcceptIncomingService(
  current: PlatformServiceCardState,
  incoming: PlatformServiceCardState,
): boolean {
  if (current.serviceType !== incoming.serviceType) {
    return false;
  }

  switch (current.status) {
    case "uploading":
      return (
        ["uploading", "package-uploaded", "upload-failed"].includes(
          incoming.status,
        ) ||
        (incoming.status === "undeployed" && Boolean(incoming.packageUuid))
      );
    case "deploying":
      return ["deploying", "deployed", "deploy-failed"].includes(
        incoming.status,
      );
    case "deploy-failed":
      return incoming.status === "deployed";
    case "undeploying":
      return [
        "undeploying",
        "undeployed",
        "package-uploaded",
        "not-installed",
      ].includes(incoming.status);
    default:
      return false;
  }
}

interface ServiceDeploymentDrawerProps {
  open: boolean;
  service?: PlatformServiceCardState | null;
  setOpen: (open: boolean) => void;
  onActionStartPolling?: () => void;
  onDeploymentSuccess?: (service: PlatformServiceCardState) => void;
  onRefetch?: () => Promise<unknown>;
  onServiceChange?: (service: PlatformServiceCardState) => void;
}

interface UploadPlatformServicePackageMutationData {
  uploadPlatformServicePackage?: {
    actionId: string;
    longJobUuid?: string;
    packageUuid?: string;
    jobResult?: string;
    transit?: string;
    uploadFileUrl?: string;
    platformService?: PlatformServiceCardState | null;
  };
}

type UnknownRecord = Record<string, unknown>;
type StandardPlatformServiceOperation = Exclude<
  PlatformServiceOperation,
  "upload-package"
>;

function getStandardActionMutation(
  operation: StandardPlatformServiceOperation,
) {
  switch (operation) {
    case "deploy-service":
      return DEPLOY_PLATFORM_SERVICE;
    case "undeploy-service":
      return UNDEPLOY_PLATFORM_SERVICE;
    case "delete-package":
      return DELETE_PLATFORM_SERVICE_PACKAGE;
  }
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function getString(record: UnknownRecord | undefined, key: string) {
  const value = record?.[key];
  return typeof value === "string" && value.length ? value : undefined;
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function extractActionErrorMessage(error: unknown): string | undefined {
  if (!error) {
    return undefined;
  }

  if (typeof error === "string") {
    const parsed = parseJson(error);
    return parsed ? extractActionErrorMessage(parsed) : error;
  }

  if (Array.isArray(error)) {
    return error.map(extractActionErrorMessage).find(Boolean);
  }

  if (!isRecord(error)) {
    return undefined;
  }

  const nestedError = isRecord(error.error) ? error.error : undefined;
  const nestedCause = isRecord(error.cause) ? error.cause : undefined;
  const nestedCauses = Array.isArray(error.causes) ? error.causes : undefined;

  return (
    getString(error, "i18nDetails") ??
    getString(error, "details") ??
    getString(error, "message") ??
    getString(error, "description") ??
    extractActionErrorMessage(nestedError) ??
    extractActionErrorMessage(nestedCause) ??
    extractActionErrorMessage(nestedCauses)
  );
}

function getPlatformServiceActionErrorMessage(
  error: unknown,
  intl: IntlShape,
): string | undefined {
  const rawMessage = extractActionErrorMessage(error);

  if (!rawMessage) {
    return undefined;
  }

  if (
    rawMessage.includes("staticIp is not specified") &&
    rawMessage.includes("has no available normal IPv4 range")
  ) {
    return intl.formatMessage({
      id: "platformService.deployError.noAutoIpv4",
      defaultMessage:
        "所选分布式端口组没有可自动分配的 IPv4 地址，请更换分布式端口组或填写 IPv4 地址。",
    });
  }

  if (rawMessage.includes("no capable primary storage for new-created VM")) {
    return intl.formatMessage({
      id: "platformService.deployError.noCapablePrimaryStorage",
      defaultMessage:
        "所选运行位置和存储位置不兼容，无法创建服务虚拟机。请更换运行位置或存储位置后重试。",
    });
  }

  return rawMessage;
}

interface ReuploadConfirmDialogProps {
  open: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  serviceName: string;
}

interface RedeployConfirmDialogProps {
  busy: boolean;
  open: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  serviceName: string;
}

function ReuploadConfirmDialog({
  open,
  onConfirm,
  onOpenChange,
  serviceName,
}: ReuploadConfirmDialogProps) {
  const intl = useIntl();

  return (
    <DialogWeakP1
      visible={open}
      setVisible={onOpenChange}
      type="warning"
      title={intl.formatMessage(
        {
          id: "platformService.reuploadDialog.title",
          defaultMessage: "重新上传 {serviceName}",
        },
        { serviceName },
      )}
      description={intl.formatMessage(
        {
          id: "platformService.reuploadDialog.description",
          defaultMessage:
            "重新上传前需要先清除之前的任务。是否继续清除之前的任务并返回上传步骤？",
        },
        { serviceName },
      )}
      cancelText={intl.formatMessage({
        id: "common.cancel",
        defaultMessage: "取消",
      })}
      confirmText={intl.formatMessage({
        id: "platformService.reuploadDialog.confirm",
        defaultMessage: "继续",
      })}
      onConfirm={onConfirm}
    />
  );
}

function RedeployConfirmDialog({
  busy,
  open,
  onConfirm,
  onOpenChange,
  serviceName,
}: RedeployConfirmDialogProps) {
  const intl = useIntl();

  return (
    <DialogWeak
      visible={open}
      setVisible={onOpenChange}
      type="warning"
      title={intl.formatMessage(
        {
          id: "platformService.redeployDialog.title",
          defaultMessage: "重新部署 {serviceName}",
        },
        { serviceName },
      )}
      description={intl.formatMessage(
        {
          id: "platformService.redeployDialog.description",
          defaultMessage:
            "上次部署失败。是否先清除失败的部署任务，再重新部署？",
        },
        { serviceName },
      )}
      footer={
        <div className="flex gap-2">
          <Button
            disabled={busy}
            variant="subtle"
            onClick={() => onOpenChange(false)}
          >
            {intl.formatMessage({
              id: "common.cancel",
              defaultMessage: "取消",
            })}
          </Button>
          <Button loading={busy} onClick={onConfirm}>
            {intl.formatMessage({
              id: "platformService.redeployDialog.confirm",
              defaultMessage: "清除并重新部署",
            })}
          </Button>
        </div>
      }
      onConfirm={onConfirm}
    />
  );
}

export const ServiceDeploymentDrawer = memo(function ServiceDeploymentDrawer({
  open,
  service,
  setOpen,
  onActionStartPolling,
  onDeploymentSuccess,
  onRefetch,
  onServiceChange,
}: ServiceDeploymentDrawerProps) {
  const intl = useIntl();
  const doAction = useAction();
  const [operationService, setOperationService] =
    useState<PlatformServiceCardState | null>(null);
  const [forcedStep, setForcedStep] = useState<DeploymentStep | null>(null);
  const [reuploadConfirmOpen, setReuploadConfirmOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [deployDialogOpen, setDeployDialogOpen] = useState(false);
  const [redeployConfirmOpen, setRedeployConfirmOpen] = useState(false);
  const [guideVisible, setGuideVisible] = useState(true);
  const [redeployPending, setRedeployPending] = useState(false);

  useEffect(() => {
    if (open) {
      setOperationService(null);
      setForcedStep(null);
      setReuploadConfirmOpen(false);
      setUploadDialogOpen(false);
      setDeployDialogOpen(false);
      setRedeployConfirmOpen(false);
      setGuideVisible(true);
      setRedeployPending(false);
    }
  }, [open, service?.serviceType]);

  useEffect(() => {
    if (!service) {
      return;
    }

    setOperationService((currentService) => {
      if (
        !currentService ||
        !shouldAcceptIncomingService(currentService, service)
      ) {
        return currentService;
      }

      return {
        ...currentService,
        ...service,
      };
    });
  }, [service]);

  const activeService = operationService ?? service;
  const serviceName = activeService
    ? formatPlatformServiceTitle(activeService.serviceType, intl)
    : "";
  const currentStep =
    forcedStep ?? (activeService ? getCurrentStep(activeService) : "upload");
  const busy = activeService ? isBusy(activeService.status) : false;

  useEffect(() => {
    if (!activeService || forcedStep === "deploy") {
      return;
    }

    if (getCurrentStep(activeService) === "deploy") {
      setForcedStep("deploy");
    }
  }, [activeService, forcedStep]);

  const showOuterServiceError = useCallback(
    (message: string, status: PlatformServiceCardState["status"]) => {
      if (!activeService) {
        return;
      }

      setOperationService((currentService) => {
        const baseService =
          currentService?.serviceType === activeService.serviceType
            ? currentService
            : activeService;
        const failedService: PlatformServiceCardState = {
          ...baseService,
          status,
          lastError: message,
        };
        onServiceChange?.(failedService);
        return failedService;
      });
    },
    [activeService, onServiceChange],
  );

  const handleLocalUploadStart = useCallback(
    ({ file, packageUuid }: { file: File; packageUuid: string }) => {
      if (!activeService) {
        return;
      }
      const nextService: PlatformServiceCardState = {
        ...activeService,
        packageUuid,
        packageName: file.name,
        status: "uploading",
        currentStage: "UploadFile",
        currentStep: file.name,
      };
      setOperationService(nextService);
      onServiceChange?.(nextService);
    },
    [activeService, onServiceChange],
  );

  const handleLocalUploadComplete = useCallback(async () => {
    if (!activeService) {
      return;
    }
    const refetchResult = await onRefetch?.();
    const nextService = getRefetchedPlatformService(
      refetchResult,
      activeService.serviceType,
    );
    if (nextService) {
      setOperationService(nextService);
      onServiceChange?.(nextService);
    }
    if (nextService && getCurrentStep(nextService) === "deploy") {
      setForcedStep("deploy");
    }
  }, [activeService, onRefetch, onServiceChange]);

  const completeLocalUpload = useCallback(
    async ({ longJobUuid }: { longJobUuid: string }) => {
      const response = await fetch(
        `/api/uploadPlatformServicePackage/complete/${encodeURIComponent(longJobUuid)}`,
        {
          method: "POST",
          headers: {
            "x-session-id": localStorage.getItem("sessionId") || "",
          },
        },
      );
      if (!response.ok) {
        throw new Error(
          `Platform service upload completion failed (${response.status})`,
        );
      }
    },
    [],
  );

  const { submitHandle: submitPlatformServicePackage } = useUploadPackage({
    uploadType: "platformServicePackage",
    actionName: intl.formatMessage({
      id: "platformService.operation.uploadPackage",
      defaultMessage: "上传安装包",
    }),
    mutation: UPLOAD_PLATFORM_SERVICE_PACKAGE,
    mutationResponseKey: "uploadPlatformServicePackage",
    jobName: "APIUploadPlatformServicePackageMsg",
    resourceType: "PlatformService",
    buildPayload: (formData, fileName, file) => ({
      ...(formData.backupStorageUuid
        ? { backupStorageUuid: formData.backupStorageUuid }
        : {}),
      fileName,
      fileSize: file?.size,
      lastModified: file?.lastModified,
      name: formData.packageName || fileName,
      serviceType: formData.serviceType,
      url: `upload://${fileName}`,
    }),
    registerSession: false,
    resumeEnabled: false,
    completeUpload: completeLocalUpload,
    onComplete: handleLocalUploadComplete,
    onStart: ({ artifactUuid, file }) =>
      handleLocalUploadStart({ file, packageUuid: artifactUuid }),
  });

  const runOperation = useCallback(
    async (
      operation: StandardPlatformServiceOperation,
      payload: Record<string, string | string[] | number | undefined>,
      options: { waitForFinish?: boolean } = {},
    ) => {
      if (!activeService) {
        return;
      }

      onActionStartPolling?.();

      const serviceType = activeService.serviceType;
      let finishResolve!: (service?: PlatformServiceCardState) => void;
      let finishReject!: (error: Error) => void;
      let latestActionErrorMessage: string | undefined;
      const completion = new Promise<PlatformServiceCardState | undefined>(
        (resolve, reject) => {
          finishResolve = resolve;
          finishReject = reject;
        },
      );

      if (operation === "deploy-service" || operation === "undeploy-service") {
        const optimisticService: PlatformServiceCardState = {
          ...activeService,
          status: operation === "deploy-service" ? "deploying" : "undeploying",
          currentStage: undefined,
          currentStep: undefined,
          progress: undefined,
        };
        setOperationService(optimisticService);
        onServiceChange?.(optimisticService);
      }

      let response: ActionMutationResult<unknown>;
      try {
        response = (await doAction({
          mutation: getStandardActionMutation(operation),
          payload: {
            ...payload,
            serviceType,
          },
          name: getOperationName(operation, intl),
          total: 1,
          type: "PlatformService",
          forceRunCallback: true,
          listenerTimeoutMs: PLATFORM_SERVICE_ACTION_LISTENER_TIMEOUT_MS,
          onProgress: (result) => {
            const errorMessage = getPlatformServiceActionErrorMessage(
              result.error,
              intl,
            );

            if (!errorMessage) {
              return;
            }

            latestActionErrorMessage = errorMessage;
          },
          onFinish: (result) => {
            void (async () => {
              const refetchResult = await onRefetch?.();
              const refetchedService = getRefetchedPlatformService(
                refetchResult,
                serviceType,
              );
              const actionInventoryService = getActionInventoryPlatformService(
                result,
                serviceType,
              );
              const resolvedService = actionInventoryService
                ? { ...refetchedService, ...actionInventoryService }
                : refetchedService;
              const actionFailed = result.fail > 0 || result.exception > 0;
              if (
                operation === "deploy-service" &&
                resolvedService &&
                !actionFailed &&
                !["deploying", "deployed", "deploy-failed"].includes(
                  resolvedService.status,
                )
              ) {
                finishResolve(resolvedService);
                return;
              }

              if (resolvedService) {
                setOperationService(resolvedService);
                onServiceChange?.(resolvedService);
              }

              if (
                operation === "deploy-service" &&
                resolvedService?.status === "deployed"
              ) {
                onDeploymentSuccess?.(resolvedService);
                setOpen(false);
                finishResolve(resolvedService);
                return;
              }

              if (
                operation === "deploy-service" &&
                resolvedService &&
                ["deploying", "deployed"].includes(resolvedService.status) &&
                actionFailed
              ) {
                finishResolve(resolvedService);
                return;
              }

              if (actionFailed) {
                const errorMessage =
                  latestActionErrorMessage ??
                  intl.formatMessage(
                    {
                      id: "platformService.operation.failed",
                      defaultMessage: "{operationName}失败",
                    },
                    { operationName: getOperationName(operation, intl) },
                  );

                if (operation === "deploy-service") {
                  const failedService: PlatformServiceCardState = {
                    ...activeService,
                    ...resolvedService,
                    status: "deploy-failed",
                    lastError: errorMessage,
                  };
                  setOperationService(failedService);
                  onServiceChange?.(failedService);
                }

                finishReject(new Error(errorMessage));
                return;
              }

              finishResolve(resolvedService);
            })().catch((error: unknown) =>
              finishReject(
                error instanceof Error ? error : new Error(String(error)),
              ),
            );
          },
        })) as ActionMutationResult<unknown>;
      } catch (error) {
        void completion.catch(() => null);
        finishReject(error instanceof Error ? error : new Error(String(error)));
        throw error;
      }
      const mutationError = getMutationErrorMessage(response);

      if (mutationError) {
        void completion.catch(() => null);
        finishReject(new Error(mutationError));
        throw new Error(mutationError);
      }

      if (options.waitForFinish) {
        return completion;
      }
      void completion.catch(() => null);
      return;
    },
    [
      activeService,
      doAction,
      intl,
      onActionStartPolling,
      onDeploymentSuccess,
      onRefetch,
      onServiceChange,
      setOpen,
    ],
  );

  const runUploadPackage = useCallback(
    async (values: UploadPackageFormValues) => {
      if (!activeService) {
        return;
      }

      onActionStartPolling?.();
      const optimisticService: PlatformServiceCardState = {
        ...activeService,
        packageName: values.packageName || values.url,
        status: "uploading",
        currentStage: "UploadFile",
        currentStep: values.packageName || values.url,
      };
      setOperationService(optimisticService);
      onServiceChange?.(optimisticService);

      const response = (await doAction({
        mutation: UPLOAD_PLATFORM_SERVICE_PACKAGE,
        payload: {
          ...(values.backupStorageUuid
            ? { backupStorageUuid: values.backupStorageUuid }
            : {}),
          name: values.packageName,
          serviceType: activeService.serviceType,
          url: values.url,
        },
        name: getOperationName("upload-package", intl),
        total: 1,
        type: "PlatformService",
        forceRunCallback: true,
      })) as ActionMutationResult<UploadPlatformServicePackageMutationData>;
      const mutationError = getMutationErrorMessage(response);
      if (mutationError) {
        throw new Error(mutationError);
      }

      const refetchResult = await onRefetch?.();
      const nextService = getRefetchedPlatformService(
        refetchResult,
        activeService.serviceType,
      );

      if (
        nextService &&
        shouldAcceptIncomingService(optimisticService, nextService)
      ) {
        setOperationService(nextService);
        onServiceChange?.(nextService);
        return nextService;
      }
    },
    [
      activeService,
      doAction,
      intl,
      onActionStartPolling,
      onRefetch,
      onServiceChange,
    ],
  );

  const undeployBeforeReupload = useCallback(async () => {
    if (
      !activeService?.instanceUuid ||
      activeService.status === "undeployed" ||
      activeService.status === "package-uploaded" ||
      activeService.status === "not-installed"
    ) {
      return;
    }

    const resolvedService = await runOperation(
      "undeploy-service",
      { instanceUuid: activeService.instanceUuid },
      { waitForFinish: true },
    );

    if (
      resolvedService?.status !== "undeployed" &&
      resolvedService?.status !== "package-uploaded" &&
      resolvedService?.status !== "not-installed"
    ) {
      throw new Error(
        intl.formatMessage({
          id: "platformService.reuploadDialog.notCleared",
          defaultMessage:
            "之前的任务尚未清除完成，请等待当前部署任务清理完成后重试。",
        }),
      );
    }
  }, [activeService, intl, runOperation]);

  const clearFailedDeploymentBeforeRedeploy = useCallback(async () => {
    if (
      activeService?.status !== "deploy-failed" ||
      !activeService.instanceUuid
    ) {
      return;
    }

    const resolvedService = await runOperation(
      "undeploy-service",
      { instanceUuid: activeService.instanceUuid },
      { waitForFinish: true },
    );
    if (
      resolvedService?.status !== "undeployed" &&
      resolvedService?.status !== "package-uploaded" &&
      resolvedService?.status !== "not-installed"
    ) {
      throw new Error(
        intl.formatMessage({
          id: "platformService.redeployDialog.notCleared",
          defaultMessage: "失败的部署任务尚未清除完成，请清除后重试。",
        }),
      );
    }
  }, [activeService, intl, runOperation]);

  const clearBeforeReupload = useCallback(async () => {
    if (!activeService?.packageUuid) {
      return;
    }

    await runOperation(
      "delete-package",
      { packageUuid: activeService.packageUuid },
      { waitForFinish: true },
    );
  }, [activeService, runOperation]);

  const handleConfirmReupload = useCallback(async () => {
    setReuploadConfirmOpen(false);

    try {
      await undeployBeforeReupload();
      await clearBeforeReupload();
      setForcedStep("upload");
      setUploadDialogOpen(true);
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : intl.formatMessage({
              id: "platformService.reuploadDialog.failed",
              defaultMessage: "清除之前的任务失败。",
            });
      showOuterServiceError(
        message,
        activeService?.status === "deploy-failed"
          ? "deploy-failed"
          : "upload-failed",
      );
    }
  }, [
    activeService?.status,
    clearBeforeReupload,
    intl,
    showOuterServiceError,
    undeployBeforeReupload,
  ]);

  const handleOpenDeploy = useCallback(() => {
    if (
      activeService?.status === "deploy-failed" &&
      activeService.instanceUuid
    ) {
      setRedeployConfirmOpen(true);
      return;
    }

    setDeployDialogOpen(true);
  }, [activeService?.instanceUuid, activeService?.status]);

  const handleConfirmRedeploy = useCallback(async () => {
    setRedeployConfirmOpen(false);
    setRedeployPending(true);

    try {
      await clearFailedDeploymentBeforeRedeploy();
      setDeployDialogOpen(true);
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : intl.formatMessage({
              id: "platformService.redeployDialog.failed",
              defaultMessage: "清除失败的部署任务失败。",
            });
      showOuterServiceError(message, "deploy-failed");
    } finally {
      setRedeployPending(false);
    }
  }, [clearFailedDeploymentBeforeRedeploy, intl, showOuterServiceError]);

  const handleUpload = useCallback(
    async (values: UploadPackageFormValues, file?: File | null) => {
      if (!activeService) {
        return;
      }

      try {
        if (values.uploadMethod === "local") {
          if (!file) {
            return;
          }
          onActionStartPolling?.();
          await submitPlatformServicePackage(
            {
              uploadMethod: "local",
              backupStorageUuid: values.backupStorageUuid,
              packageName: values.packageName ?? file.name,
              serviceType: activeService.serviceType,
            },
            file,
          );
          return;
        }

        const nextService = await runUploadPackage(values);

        if (nextService && getCurrentStep(nextService) === "deploy") {
          setForcedStep("deploy");
        }
      } catch (error) {
        const message =
          error instanceof Error && error.message
            ? error.message
            : intl.formatMessage({
                id: "platformService.uploadDialog.failed",
                defaultMessage: "上传安装包失败。",
              });
        showOuterServiceError(message, "upload-failed");
        setUploadDialogOpen(false);
      }
    },
    [
      activeService,
      intl,
      onActionStartPolling,
      runUploadPackage,
      showOuterServiceError,
      submitPlatformServicePackage,
    ],
  );

  const handleDeploy = useCallback(
    async (values: DeployServiceFormValues) => {
      if (!activeService?.packageUuid) {
        return;
      }

      try {
        await runOperation("deploy-service", {
          packageUuid: activeService.packageUuid,
          name: values.name,
          clusterUuid: getHostClusterUuid(values.host[0]),
          hostUuid: values.host[0]?.uuid,
          primaryStorageUuidForRootVolume: values.primaryStorage[0]?.uuid,
          l3NetworkUuids: values.l3Networks.map((network) => network.uuid),
          cpuNum: Number(values.cpuNum),
          memorySize: Number(values.memoryGiB.number) * GIB,
          staticIp: getNonEmptyText(values.ipAddress),
          netmask: getNonEmptyText(values.netmask),
          gateway: getNonEmptyText(values.gateway),
          allocatorStrategy: PLATFORM_SERVICE_ALLOCATOR_STRATEGY,
          language: getPlatformServiceDeployLanguage(intl.locale),
        });

        setDeployDialogOpen(false);
      } catch (error) {
        const refetchResult = await onRefetch?.();
        const refetchedService = getRefetchedPlatformService(
          refetchResult,
          activeService.serviceType,
        );
        if (
          refetchedService &&
          ["deploying", "deployed"].includes(refetchedService.status)
        ) {
          setOperationService(refetchedService);
          onServiceChange?.(refetchedService);
          if (refetchedService.status === "deployed") {
            onDeploymentSuccess?.(refetchedService);
            setOpen(false);
          }
          setDeployDialogOpen(false);
          return;
        }

        const errorMessage =
          error instanceof Error && error.message
            ? error.message
            : intl.formatMessage(
                {
                  id: "platformService.operation.failed",
                  defaultMessage: "{operationName}失败",
                },
                {
                  operationName: getOperationName("deploy-service", intl),
                },
              );

        setOperationService((currentService) => {
          const baseService =
            currentService?.serviceType === activeService.serviceType
              ? currentService
              : activeService;
          const failedService: PlatformServiceCardState = {
            ...baseService,
            status: "deploy-failed",
            lastError: errorMessage,
          };
          onServiceChange?.(failedService);
          return failedService;
        });
        setDeployDialogOpen(false);
        throw error;
      }
    },
    [
      activeService,
      intl,
      onDeploymentSuccess,
      onRefetch,
      onServiceChange,
      runOperation,
      setOpen,
    ],
  );

  const handleClose = () => setOpen(false);

  return (
    <Drawer
      open={open}
      placement="right"
      setOpen={(nextOpen) =>
        setOpen(typeof nextOpen === "function" ? nextOpen(open) : nextOpen)
      }
      style={{ width: 760 }}
    >
      <DrawerHeader onClose={handleClose}>
        {intl.formatMessage(
          {
            id: "platformService.deploymentDrawer.title",
            defaultMessage: "部署 {serviceName}",
          },
          { serviceName },
        )}
      </DrawerHeader>
      {activeService && currentStep === "deploy" ? (
        <DeployStepPanel
          busy={busy}
          guideVisible={guideVisible}
          service={activeService}
          serviceName={serviceName}
          onRequestReupload={() => {
            setReuploadConfirmOpen(true);
          }}
          onOpenDeploy={handleOpenDeploy}
          onToggleGuide={() => setGuideVisible((visible) => !visible)}
        />
      ) : activeService ? (
        <UploadStepPanel
          busy={busy}
          guideVisible={guideVisible}
          service={activeService}
          serviceName={serviceName}
          onOpenUpload={() => setUploadDialogOpen(true)}
          onRequestReupload={() => {
            setReuploadConfirmOpen(true);
          }}
          onToggleGuide={() => setGuideVisible((visible) => !visible)}
        />
      ) : null}
      {activeService ? (
        <PlatformServicePackageUploadDialog
          busy={busy}
          open={uploadDialogOpen}
          service={activeService}
          serviceName={serviceName}
          onOpenChange={setUploadDialogOpen}
          onSubmit={handleUpload}
        />
      ) : null}
      {activeService ? (
        <PlatformServiceDeployDialog
          busy={busy}
          open={deployDialogOpen}
          service={activeService}
          serviceName={serviceName}
          onOpenChange={setDeployDialogOpen}
          onSubmit={handleDeploy}
        />
      ) : null}
      <ReuploadConfirmDialog
        open={reuploadConfirmOpen}
        onConfirm={() => void handleConfirmReupload()}
        onOpenChange={setReuploadConfirmOpen}
        serviceName={serviceName}
      />
      <RedeployConfirmDialog
        busy={redeployPending}
        open={redeployConfirmOpen}
        onConfirm={() => void handleConfirmRedeploy()}
        onOpenChange={setRedeployConfirmOpen}
        serviceName={serviceName}
      />
    </Drawer>
  );
});
