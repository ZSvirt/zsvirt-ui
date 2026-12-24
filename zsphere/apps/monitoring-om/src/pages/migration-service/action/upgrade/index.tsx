import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import {
  FieldStack,
  InputField,
  RadioGroupField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import {
  saveUploadFileHandle,
  useAction,
  useUploadPackage,
  type UploadFileHandle,
} from "@zstack/zsphere-hooks";
import { simpleHash } from "@zstack/zsphere-utils";
import React, { useCallback, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { extractVersionFromName, compareVersion } from "../../utils";
import { FileUploadField } from "../components/file-upload-field";
import {
  buildCleanupUpgradePackageAction,
  buildUpgradeMigrationServiceAction,
} from "./action-request";
import {
  executeUpgradeRequest,
  runUpgradeAfterSuccessfulCleanup,
} from "./orchestration";
import { buildUpgradeMigrationServicePayload } from "./payload";
import {
  upgradeMigrationPackageSchema,
  type UpgradeMethod,
  type UploadMethod,
  type UpgradeMigrationPackageFormValues,
} from "./schema";

const UPGRADE_MIGRATION_SERVICE = gql`
  mutation upgradeMigrationService($input: UpgradeMigrationServiceInput!) {
    upgradeMigrationService(input: $input) {
      actionId
      jobResult
      transit
    }
  }
`;

const CLEAN_UPGRADE_SOFTWARE_PACKAGE = gql`
  mutation cleanUpgradeSoftwarePackage(
    $input: CleanUpgradeSoftwarePackageInput!
  ) {
    cleanUpgradeSoftwarePackage(input: $input) {
      actionId
    }
  }
`;

const MIGRATION_PACKAGE_ACCEPT_EXTENSIONS = [".tar.gz"];

interface UpgradeModalProps {
  visible: boolean;
  setVisible: (visible: boolean) => void;
  serviceVersion?: string;
  onActionStartPolling?: () => void;
  /** true = 重新升级模式（显示升级方式选项），false = 首次升级模式 */
  isRetry?: boolean;
  /** SoftwarePackage UUID，升级 API 必需 */
  softwarePackageUuid?: string;
  /** SoftwarePackage 当前状态，用于决定重新升级时的可用操作 */
  softwarePackageStatus?: string;
}

const UpgradeModal: React.FC<UpgradeModalProps> = ({
  visible,
  setVisible,
  serviceVersion,
  onActionStartPolling,
  isRetry = false,
  softwarePackageUuid,
  softwarePackageStatus,
}) => {
  const intl = useIntl();
  const doAction = useAction();

  /**
   * UpgradeExecuteFailed: 可以 Reexecute（使用现有升级包）或重新上传
   * UpgradePackageUploadFailed: 只能重新上传（镜像不完整，无法 Reexecute）
   */
  const canReexecute =
    isRetry && softwarePackageStatus === "UpgradeExecuteFailed";

  /** 校验包名中的版本号是否高于当前已安装版本，不允许降级或同版本升级 */
  const validatePackageVersion = useMemo(() => {
    return (packageName: string): string | null => {
      if (!serviceVersion || !packageName) {
        return null;
      }

      const pkgVersion = extractVersionFromName(packageName);
      if (!pkgVersion) {
        return null;
      }

      if (compareVersion(pkgVersion, serviceVersion) <= 0) {
        return intl.formatMessage(
          {
            id: "migration.upgrade.version.too.low",
            defaultMessage: "The installation package version ({pkgVersion}) cannot be lower than or equal to the current version ({currentVersion}). Downgrades are not supported.",
          },
          { pkgVersion, currentVersion: serviceVersion },
        );
      }
      return null;
    };
  }, [serviceVersion, intl]);

  const defaultValues = useMemo<UpgradeMigrationPackageFormValues>(
    () => ({
      upgradeMethod: canReexecute ? "useExisting" : undefined,
      uploadMethod: "url",
      url: "",
      dragger: undefined,
      installPath: "/zmigrate/package",
    }),
    [canReexecute],
  );
  const formSchema = useMemo(
    () =>
      upgradeMigrationPackageSchema(intl, {
        canReexecute,
        validatePackageVersion,
      }),
    [canReexecute, intl, validatePackageVersion],
  );
  const form = useForm<UpgradeMigrationPackageFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
  const upgradeMethod = form.watch("upgradeMethod");
  const uploadMethod = form.watch("uploadMethod");

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const uploadPackage = useUploadPackage({
    uploadType: "migrationServicePackage",
    recovery: {
      mode: "session",
      hashCheckEndpoint: "/api/uploadMigrationServicePackagehashcheck",
    },
    mutation: UPGRADE_MIGRATION_SERVICE,
    mutationResponseKey: "upgradeMigrationService",
    actionName: intl.formatMessage({
      id: "migration.upgrade.service",
      defaultMessage: "Upgrade Migration Service",
    }),
    jobName: "APIUploadAndExecuteSoftwareUpgradePackageMsg",
    resourceType: "MigrationService",
    buildPayload: (formData, fileName) =>
      buildUpgradeMigrationServicePayload({
        softwarePackageUuid: softwarePackageUuid || "",
        upgradeType: "Normal",
        uploadMethod: formData.uploadMethod as UploadMethod,
        url: formData.url as string | undefined,
        installPath: formData.installPath as string | undefined,
        fileName,
      }),
  });

  const handleRecoverableFileSelected = useCallback(
    async (file: File, handle: UploadFileHandle) => {
      try {
        const hash = await simpleHash(file);
        await saveUploadFileHandle(hash, handle, file);
      } catch (error) {
        console.warn(
          "[MigrationService] failed to persist upload file handle",
          {
            errorName: error instanceof Error ? error.name : typeof error,
          },
        );
      }
    },
    [],
  );

  const title = isRetry
    ? intl.formatMessage({
        id: "migration.retry.upgrade.service",
        defaultMessage: "Re-upgrade Migration Service",
      })
    : intl.formatMessage({
        id: "migration.upgrade.service",
        defaultMessage: "Upgrade Migration Service",
      });

  const submitHandle = useCallback(
    async (values: UpgradeMigrationPackageFormValues) => {
      onActionStartPolling?.();

      const effectiveUpgradeMethod: UpgradeMethod = canReexecute
        ? (values.upgradeMethod ?? "useExisting")
        : "reupload";
      const effectiveUploadMethod: UploadMethod = values.uploadMethod;
      const upgradeType =
        effectiveUpgradeMethod === "useExisting" ? "Reexecute" : "Normal";

      const fileName =
        effectiveUpgradeMethod === "reupload"
          ? effectiveUploadMethod === "url"
            ? (values.url ?? "").split("/").pop()
            : values.dragger?.name
          : undefined;

      const payload = buildUpgradeMigrationServicePayload({
        softwarePackageUuid: softwarePackageUuid || "",
        upgradeType,
        uploadMethod: effectiveUploadMethod,
        url: values.url,
        installPath: values.installPath,
        fileName,
      });

      const executeUpgrade = () =>
        executeUpgradeRequest({
          isLocalUpload:
            effectiveUpgradeMethod === "reupload" && effectiveUploadMethod === "local",
          submitLocalUpload: () =>
            uploadPackage.submitHandle(values, values.dragger),
          submitUrlUpgrade: () =>
            doAction(
              buildUpgradeMigrationServiceAction({
                mutation: UPGRADE_MIGRATION_SERVICE,
                payload,
                name: intl.formatMessage({
                  id: "migration.upgrade.service",
                  defaultMessage: "Upgrade Migration Service",
                }),
              }),
            ),
        });

      // 重新上传模式下，先清理旧的升级包，清理完成后再执行升级
      let execution: Promise<unknown>;
      if (
        isRetry &&
        effectiveUpgradeMethod === "reupload" &&
        softwarePackageUuid
      ) {
        execution = runUpgradeAfterSuccessfulCleanup({
          executeUpgrade,
          submitCleanup: (onFinish) =>
            doAction(
              buildCleanupUpgradePackageAction({
                mutation: CLEAN_UPGRADE_SOFTWARE_PACKAGE,
                softwarePackageUuid,
                name: intl.formatMessage({
                  id: "migration.clean.upgrade.package",
                  defaultMessage: "Cleanup Upgrade Package",
                }),
                onFinish,
              }),
            ),
        });
      } else {
        execution = executeUpgrade();
      }

      await execution;
    },
    [
      canReexecute,
      doAction,
      intl,
      isRetry,
      onActionStartPolling,
      softwarePackageUuid,
      uploadPackage,
    ],
  );

  const alertMessage = isRetry
    ? intl.formatMessage({
        id: "migration.retry.upgrade.alert",
        defaultMessage: "If you need to reupload the migration service upgrade package, ensure the image storage has sufficient capacity.",
      })
    : intl.formatMessage({
        id: "migration.upgrade.alert",
        defaultMessage: "Before uploading the migration service upgrade package, ensure the image storage has sufficient free space and no active migration tasks are running. We recommend manually verifying the task status before proceeding.",
      });

  const renderUploadFields = () => (
    <>
      <RadioGroupField
        form={form}
        name="uploadMethod"
        label={intl.formatMessage({
          id: "upload.method",
          defaultMessage: "Upload By",
        })}
        options={[
          {
            value: "url",
            label: intl.formatMessage({
              id: "url",
              defaultMessage: "URL",
            }),
          },
          {
            value: "local",
            label: intl.formatMessage({
              id: "local.file.upload",
              defaultMessage: "Local File",
            }),
          },
        ]}
      />

      {uploadMethod === "url" ? (
        <InputField form={form} name="url" label="URL" required size="m" />
      ) : (
        <FileUploadField
          form={form}
          name="dragger"
          label={intl.formatMessage({
            id: "installation.package",
            defaultMessage: "Installation Package",
          })}
          required
          acceptExtensions={MIGRATION_PACKAGE_ACCEPT_EXTENSIONS}
          onFileSelected={handleRecoverableFileSelected}
        />
      )}

      <InputField
        form={form}
        name="installPath"
        label={intl.formatMessage({
          id: "storage.path",
          defaultMessage: "Storage Path",
        })}
        required
        size="m"
      />
    </>
  );

  return (
    <DialogForm
      title={title}
      visible={visible}
      setVisible={setVisible}
      onCancel={() => form.reset(defaultValues)}
      form={dialogForm}
      onOk={submitHandle}
      alertType="info"
      alertMessage={alertMessage}
    >
      <Form {...form}>
        <FieldStack>
          <div className="flex min-h-8 flex-row items-center gap-2">
            <div className="box-border flex h-min w-40 min-w-40 items-center gap-1 text-sm text-neutral-600">
              {intl.formatMessage({
                id: "migration.service.version",
                defaultMessage: "Migration Service Version",
              })}
            </div>
            <div className="text-sm text-neutral-800">
              {serviceVersion || "-"}
            </div>
          </div>

          {canReexecute ? (
            <>
              <RadioGroupField
                form={form}
                name="upgradeMethod"
                label={intl.formatMessage({
                  id: "migration.upgrade.method",
                  defaultMessage: "Upgrade Method",
                })}
                options={[
                  {
                    value: "useExisting",
                    label: intl.formatMessage({
                      id: "migration.upgrade.use.existing",
                      defaultMessage: "Use Existing Upgrade Package",
                    }),
                  },
                  {
                    value: "reupload",
                    label: intl.formatMessage({
                      id: "migration.upgrade.reupload",
                      defaultMessage: "Reupload Upgrade Package",
                    }),
                  },
                ]}
              />
              {upgradeMethod === "reupload" ? renderUploadFields() : null}
            </>
          ) : (
            renderUploadFields()
          )}
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

export default UpgradeModal;
