import { useApolloClient, useQuery } from "@apollo/client";
import { useAction } from "@zstack/zsphere-hooks";
import { useCallback, useState } from "react";
import type { IntlShape } from "react-intl";
import { useIntl } from "react-intl";

import type { PlatformServiceCardState } from "../all-services/types";
import {
  CHECK_PLATFORM_SERVICE_HEALTH,
  DEPLOY_PLATFORM_SERVICE,
  GET_ZLR_PLATFORM_SERVICE,
  GET_ZLR_UNINSTALL_PRECHECK,
  UNDEPLOY_PLATFORM_SERVICE,
  UPLOAD_PLATFORM_SERVICE_PACKAGE,
} from "./queries";

const GIB = 1024 ** 3;

type ZlrPlatformServiceOperation =
  | "upload-package"
  | "deploy-service"
  | "check-health"
  | "undeploy-service";

type IpAllocationMode = "Dhcp" | "Static";

interface ZlrPlatformServiceQueryData {
  platformService?: PlatformServiceCardState | null;
}

export interface ZlrUninstallPrecheck {
  canShutdown: boolean;
  hasReplicationTasks: boolean;
  replicationTaskCount: number;
}

interface ActionMutationResult<TData> {
  data?: TData;
}

export interface UploadPackageFormValues {
  packageName: string;
  backupStorageUuid?: string;
  url?: string;
}

export interface DeployServiceFormValues {
  name: string;
  clusterUuid: string;
  zoneUuid?: string;
  hostUuid?: string;
  primaryStorageUuid: string;
  l3NetworkUuid: string;
  l3NetworkUuids?: string[];
  cpuNum: string;
  memoryGiB: string;
  diskGiB?: string;
  ipAllocationMode: IpAllocationMode;
  ipAddress?: string;
  netmask?: string;
  gateway?: string;
}

function getOperationName(
  operation: ZlrPlatformServiceOperation,
  intl: IntlShape,
): string {
  switch (operation) {
    case "upload-package":
      return intl.formatMessage({
        id: "platformService.operation.uploadPackage",
        defaultMessage: "Upload Package",
      });
    case "deploy-service":
      return intl.formatMessage({
        id: "platformService.operation.deployService",
        defaultMessage: "Install Service",
      });
    case "check-health":
      return intl.formatMessage({
        id: "platformService.action.checkHealth",
        defaultMessage: "Check Health",
      });
    case "undeploy-service":
      return intl.formatMessage({
        id: "platformService.operation.undeployService",
        defaultMessage: "Undeploy Service",
      });
  }
}

function getOperationMutation(operation: ZlrPlatformServiceOperation) {
  switch (operation) {
    case "upload-package":
      return UPLOAD_PLATFORM_SERVICE_PACKAGE;
    case "deploy-service":
      return DEPLOY_PLATFORM_SERVICE;
    case "check-health":
      return CHECK_PLATFORM_SERVICE_HEALTH;
    case "undeploy-service":
      return UNDEPLOY_PLATFORM_SERVICE;
  }
}

export function useZlrPlatformService() {
  const intl = useIntl();
  const apolloClient = useApolloClient();
  const doAction = useAction();
  const [operationService, setOperationService] =
    useState<PlatformServiceCardState | null>(null);
  const { data, loading, refetch } = useQuery<ZlrPlatformServiceQueryData>(
    GET_ZLR_PLATFORM_SERVICE,
    {
      variables: { serviceType: "ZLR" },
      fetchPolicy: "no-cache",
    },
  );

  const service = operationService ?? data?.platformService ?? undefined;
  const refreshService = useCallback(
    () =>
      refetch().then((refetchResult) => {
        const nextService = refetchResult.data?.platformService ?? undefined;
        if (nextService) {
          setOperationService(nextService);
        }
        return nextService;
      }),
    [refetch],
  );

  const runOperation = useCallback(
    (
      operation: ZlrPlatformServiceOperation,
      payload: Record<string, string | string[] | number | undefined> = {},
    ) => {
      if (
        service &&
        (operation === "deploy-service" || operation === "undeploy-service")
      ) {
        setOperationService({
          ...service,
          status: operation === "deploy-service" ? "deploying" : "undeploying",
        });
      }

      return new Promise<PlatformServiceCardState | undefined>(
        (resolve, reject) => {
          const action = doAction({
            mutation: getOperationMutation(operation),
            payload: {
              ...payload,
              serviceType: "ZLR",
            },
            name: getOperationName(operation, intl),
            total: 1,
            type: "PlatformService",
            forceRunCallback: true,
            listenerTimeoutMs: 2 * 60 * 60 * 1000,
            onFinish: (result) => {
              void refetch()
                .then((refetchResult) => {
                  const nextService =
                    refetchResult.data?.platformService ?? undefined;
                  if (nextService) {
                    setOperationService(nextService);
                  }
                  if (result.fail > 0 || result.exception > 0) {
                    reject(
                      new Error(`${getOperationName(operation, intl)} failed`),
                    );
                    return;
                  }
                  resolve(nextService);
                })
                .catch(reject);
            },
          }) as Promise<ActionMutationResult<unknown>>;

          void action.catch(reject);
        },
      );
    },
    [doAction, intl, refetch, service],
  );

  const uploadPackage = useCallback(
    (values: UploadPackageFormValues) =>
      runOperation("upload-package", {
        name: values.packageName,
        packageName: values.packageName,
        ...(values.backupStorageUuid
          ? { backupStorageUuid: values.backupStorageUuid }
          : {}),
        url: values.url,
      }),
    [runOperation],
  );

  const deployService = useCallback(
    (values: DeployServiceFormValues) => {
      if (!service?.packageUuid) {
        return Promise.resolve();
      }

      return runOperation("deploy-service", {
        packageUuid: service.packageUuid,
        name: values.name,
        zoneUuid: values.zoneUuid,
        clusterUuid: values.clusterUuid,
        hostUuid: values.hostUuid,
        primaryStorageUuid: values.primaryStorageUuid,
        l3NetworkUuids: values.l3NetworkUuids?.length
          ? values.l3NetworkUuids
          : [values.l3NetworkUuid],
        cpuNum: Number(values.cpuNum),
        memorySize: Number(values.memoryGiB) * GIB,
        diskSize: values.diskGiB?.trim().length
          ? Number(values.diskGiB) * GIB
          : undefined,
        ipAllocationMode: values.ipAllocationMode,
        ipAddress:
          values.ipAllocationMode === "Static" ? values.ipAddress : undefined,
        netmask:
          values.ipAllocationMode === "Static" ? values.netmask : undefined,
        gateway:
          values.ipAllocationMode === "Static" ? values.gateway : undefined,
      });
    },
    [runOperation, service?.packageUuid],
  );

  const checkHealth = useCallback(() => {
    if (!service?.instanceUuid) {
      return Promise.resolve();
    }
    return runOperation("check-health", {
      instanceUuid: service.instanceUuid,
    });
  }, [runOperation, service?.instanceUuid]);

  const getUninstallPrecheck =
    useCallback(async (): Promise<ZlrUninstallPrecheck> => {
      if (!service?.instanceUuid) {
        throw new Error("ZLR instance UUID is unavailable");
      }
      const { data } = await apolloClient.query<{
        zlrUninstallPrecheck: ZlrUninstallPrecheck;
      }>({
        query: GET_ZLR_UNINSTALL_PRECHECK,
        variables: { uuid: service.instanceUuid },
        fetchPolicy: "network-only",
      });
      const result = data?.zlrUninstallPrecheck;
      if (
        typeof result?.canShutdown !== "boolean" ||
        typeof result?.hasReplicationTasks !== "boolean" ||
        !Number.isSafeInteger(result.replicationTaskCount) ||
        result.replicationTaskCount < 0
      ) {
        throw new Error("Invalid ZLR uninstall precheck response");
      }
      return result;
    }, [apolloClient, service?.instanceUuid]);

  const undeployService = useCallback(() => {
    if (!service?.instanceUuid) {
      return Promise.resolve();
    }
    return runOperation("undeploy-service", {
      instanceUuid: service.instanceUuid,
    });
  }, [runOperation, service?.instanceUuid]);

  return {
    service,
    loading,
    uploadPackage,
    deployService,
    checkHealth,
    getUninstallPrecheck,
    undeployService,
    refreshService,
  };
}
