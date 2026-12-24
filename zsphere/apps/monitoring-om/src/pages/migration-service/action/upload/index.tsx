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
  useUploadPackage,
  type UploadFileHandle,
} from "@zstack/zsphere-hooks";
import { simpleHash } from "@zstack/zsphere-utils";
import React, { useCallback, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { buildMigrationPackageUploadPayload } from "./payload";
import { FileUploadField } from "../components/file-upload-field";
import {
  uploadMigrationPackageSchema,
  type UploadMigrationPackageFormValues,
} from "./schema";

const ADD_MIGRATION_SERVICE_PACKAGE = gql`
  mutation addMigrationServicePackage(
    $input: AddMigrationServicePackageInput!
  ) {
    addMigrationServicePackage(input: $input) {
      actionId
      jobResult
      transit
    }
  }
`;

const MIGRATION_PACKAGE_ACCEPT_EXTENSIONS = [".tar.gz"];

interface UploadModalProps {
  visible: boolean;
  setVisible: (visible: boolean) => void;
  onActionStartPolling?: () => void;
}

const UploadModal: React.FC<UploadModalProps> = ({
  visible,
  setVisible,
  onActionStartPolling,
}) => {
  const intl = useIntl();

  const defaultValues = useMemo<UploadMigrationPackageFormValues>(
    () => ({
      uploadMethod: "url",
      url: "",
      dragger: undefined,
      installPath: "/zmigrate/package",
    }),
    [],
  );
  const formSchema = useMemo(() => uploadMigrationPackageSchema(intl), [intl]);
  const form = useForm<UploadMigrationPackageFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onChange",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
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
    mutation: ADD_MIGRATION_SERVICE_PACKAGE,
    mutationResponseKey: "addMigrationServicePackage",
    actionName: intl.formatMessage({
      id: "migration.upload.package",
      defaultMessage: "Upload Migration Service Package",
    }),
    jobName: "APIUploadSoftwarePackageToBackupStorageMsg",
    resourceType: "MigrationService",
    buildPayload: (formData, fileName) =>
      buildMigrationPackageUploadPayload(
        {
          uploadMethod: formData.uploadMethod as "url" | "local",
          installPath: formData.installPath as string,
          url: formData.url as string | undefined,
        },
        fileName,
      ),
  });
  const { submitHandle: submitUploadPackage } = uploadPackage;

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

  const submitHandle = useCallback(
    async (values: UploadMigrationPackageFormValues): Promise<void> => {
      onActionStartPolling?.();
      const uploadFile =
        values.uploadMethod === "local" ? values.dragger : undefined;

      await submitUploadPackage(values, uploadFile);
    },
    [onActionStartPolling, submitUploadPackage],
  );

  return (
    <DialogForm
      title={intl.formatMessage({
        id: "migration.upload.package",
        defaultMessage: "Upload Migration Service Package",
      })}
      visible={visible}
      setVisible={setVisible}
      onCancel={() => form.reset(defaultValues)}
      form={dialogForm}
      onOk={submitHandle}
      alertType="info"
      alertMessage={intl.formatMessage({
        id: "migration.upload.package.alert",
        defaultMessage: "Ensure sufficient storage space on the image storage before uploading the migration service package.",
      })}
    >
      <Form {...form}>
        <FieldStack>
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
        </FieldStack>
      </Form>
    </DialogForm>
  );
};

export default UploadModal;
