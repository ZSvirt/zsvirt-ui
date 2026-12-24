import { FieldStack, InputNumberField, InputUnitField } from "@zstack/form";
import type { BackupStorage as IBackupStorage } from "@zstack/zsphere-types/graphql";
import React, { useMemo } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import type { BackupStorageModifyConfigValues } from "../schema";

import style from "./style.module.less";

interface IProps {
  form: UseFormReturn<BackupStorageModifyConfigValues>;
  current?: IBackupStorage;
}

const BasicPart: React.FC<IProps> = ({ form }) => {
  const intl = useIntl();
  const unitList = useMemo(
    () =>
      ["KB", "MB", "GB", "TB"].map((unit) => ({
        value: unit,
        displayName: unit,
      })),
    [],
  );

  return (
    <div className={style.card}>
      <div className={style.title}>
        <div className={style.rect} />
        <div className={style.text}>
          {intl.formatMessage({
            id: "advancedSetting",
            defaultMessage: "Advanced Settings",
          })}
        </div>
      </div>

      <FieldStack>
        <InputUnitField
          form={form}
          name="reservedCapacity"
          label={intl.formatMessage({
            id: "backupStorage.reservedCapacity",
            defaultMessage: "Reserved Capacity",
          })}
          labelTooltip={
            <ReactMarkdown>
              {intl.formatMessage({
                id: "backupStorage.field.reservedCapacity.tooltip",
                defaultMessage: `### Reserved Capacity for Image Storage

The reserved storage space for an image storage when it is being used. Default is 1GB, unit is KB/MB/GB/TB.`,
              })}
            </ReactMarkdown>
          }
          required
          unitList={unitList}
          className="w-20"
        />
        <InputNumberField
          form={form}
          name="blobUploadConcurrency"
          label={intl.formatMessage({
            id: "imageStorage.blob.upload.concurrency",
            defaultMessage: "Image Blob Upload Concurrency",
          })}
          labelTooltip={
            <ReactMarkdown>
              {intl.formatMessage({
                id: "backupStorage.field.blobUploadConcurrency.tooltip",
                defaultMessage: `### Image Blob Upload Concurrency

1. Specify the blob upload concurrency when you upload an image. Default: 1. Valid values: 1 to 16. Increasing blob download concurrency increases the efficiency of cloning virtual machines and creating images.

2. To set a blob upload concurrency, take the network bandwidth, storage medium, and CPU cores into consideration. A higher concurrency does not necessarily equal a higher image upload speed in some scenarios. We recommend that you set the concurrency to 2 if you use a gigabit network and 4-8 if you use a 10-gigabit network. If you use a tape library as the image storage medium, we recommend that you set the concurrency as 1.`,
              })}
            </ReactMarkdown>
          }
          required
          valueMode="string"
          className="w-20"
          suffix={
            intl.locale === "zh-CN"
              ? intl.formatMessage({ id: "count", defaultMessage: " " })
              : undefined
          }
        />
        <InputNumberField
          form={form}
          name="blobDownloadConcurrency"
          label={intl.formatMessage({
            id: "imageStorage.blob.download.concurrency",
            defaultMessage: "Image Blob Download Concurrency",
          })}
          labelTooltip={
            <ReactMarkdown>
              {intl.formatMessage({
                id: "backupStorage.field.blobDownloadConcurrency.tooltip",
                defaultMessage: `### Image Blob Download Concurrency

1. Specify the blob download concurrency when you download an image. Default: 1. Valid values: 1 to 16. Increasing blob download concurrency increases the efficiency of creating virtual machines in certain scenarios.

2. To set a blob download concurrency, take the network bandwidth, storage medium, and CPU cores into consideration. A higher concurrency does not necessarily equal a higher image download speed in some scenarios. We recommend that you set the concurrency to 2 if you use a gigabit network and 4-8 if you use a 10-gigabit network. `,
              })}
            </ReactMarkdown>
          }
          required
          valueMode="string"
          className="w-20"
          suffix={
            intl.locale === "zh-CN"
              ? intl.formatMessage({ id: "count", defaultMessage: " " })
              : undefined
          }
        />
      </FieldStack>
    </div>
  );
};

export default React.memo(BasicPart);
