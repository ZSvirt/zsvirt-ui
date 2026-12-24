import { FormItem, FormLabel } from "@zstack/design";
import { FieldStack, InputField, InputNumberField } from "@zstack/form";
import { Auth } from "@zstack/zsphere-components";
import { BackupStorageType } from "@zstack/zsphere-types";
import type { BackupStorage as IBackupStorage } from "@zstack/zsphere-types/graphql";
import React from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import type { BackupStorageModifyConfigValues } from "../schema";

import style from "./style.module.less";

interface IProps {
  form: UseFormReturn<BackupStorageModifyConfigValues>;
  current?: IBackupStorage;
}

const ConfigPart: React.FC<IProps> = ({ form }) => {
  const intl = useIntl();
  const type = form.watch("type");
  const url = form.watch("url");
  const poolName = form.watch("poolName");

  return (
    <div className={style.card}>
      <div className={style.title}>
        <div className={style.rect} />
        <div className={style.text}>
          {intl.formatMessage({
            id: "config.info",
            defaultMessage: "Configurations",
          })}
        </div>
      </div>

      <FieldStack>
        {type === BackupStorageType.ImageStoreBackupStorage && (
          <>
            <InputField
              form={form}
              name="hostname"
              label={intl.formatMessage({
                id: "backupStorage.hostname",
                defaultMessage: "Image Storage IP",
              })}
              required
              size="m"
            />
            <InputNumberField
              form={form}
              name="sshPort"
              label={intl.formatMessage({
                id: "sshPort",
                defaultMessage: "SSH Port",
              })}
              required
              controls={false}
              className="w-80"
            />
            <InputField
              form={form}
              name="username"
              label={intl.formatMessage({
                id: "username",
                defaultMessage: "Username",
              })}
              required
              size="m"
            />
            <FormItem className="flex flex-row gap-2">
              <FormLabel
                className="mt-[5px] flex"
                required
                info={
                  <ReactMarkdown>
                    {intl.formatMessage({
                      id: "backupStorage.field.url.tooltip",
                      defaultMessage: `### Mount Path
It is recommended to mount a large capacity for this URL. Ensure that you enter the absolute path of this directory.`,
                    })}
                  </ReactMarkdown>
                }
              >
                {intl.formatMessage({
                  id: "mountPath",
                  defaultMessage: "Mount Path",
                })}
              </FormLabel>
              <div className="flex flex-col">
                <div className="flex min-h-8 items-center text-neutral-700">
                  {url}
                </div>
                <div className="mt-1 text-xs leading-4 text-neutral-500">
                  {intl.formatMessage({
                    id: "backupStorage.field.url.description",
                    defaultMessage: "System directories such as /, /dev, /proc, /sys, /usr/bin, and /bin cannot be used. Using system directories might cause hosts unable to work properly.",
                  })}
                </div>
              </div>
            </FormItem>
          </>
        )}

        {type === BackupStorageType.Ceph && (
          <FormItem className="flex flex-row gap-2">
            <FormLabel
              className="mt-[5px] flex"
              info={
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "backupStorage.field.backupStoragePool.tooltip",
                    defaultMessage: `### Image Storage Pool
1. You can specify a storage pool for the  Distributed Storage  backup storage to store images. If not specified, the Cloud creates one automatically.
2. To specify a storage pool, make sure that a storage pool is already available in the  Distributed Storage  cluster. Then you can specify the UUID of the storage pool.`,
                  })}
                </ReactMarkdown>
              }
            >
              {intl.formatMessage({
                id: "backupStorage.pool",
                defaultMessage: "Image Storage Pool",
              })}
            </FormLabel>
            <div className="flex min-h-8 items-center text-neutral-700">
              {poolName}
            </div>
          </FormItem>
        )}

        {type === BackupStorageType.ImageStoreBackupStorage && (
          <Auth
            type="block"
            authKey="image.sync.network"
            resource="backup.storage"
          >
            <InputField
              form={form}
              name="syncImageNetwork"
              label={intl.formatMessage({
                id: "imageSyncNetwork",
                defaultMessage: "Image Sync Network",
              })}
              labelTooltip={
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "backupStorage.field.imageSyncNetwork.tooltip",
                    defaultMessage: `### Image Sync Network

1. If you deployed a dedicated network for image synchronization, enter its CIDR.
2. If not set, a management network will be used by default for image synchronization.
3. If you set an image synchronization network for both a source image storage and a destination image storage, only the image synchronization network of the destination image storage works.`,
                  })}
                </ReactMarkdown>
              }
              size="m"
            />
          </Auth>
        )}

        <InputField
          form={form}
          name="dataNetwork"
          label={intl.formatMessage({
            id: "dataNetwork",
            defaultMessage: "Data Network",
          })}
          labelTooltip={
            <ReactMarkdown>
              {intl.formatMessage({
                id: "backupStorage.field.dataNetwork.tooltip",
                defaultMessage: `### Data Network

A data network is a type of network where compute nodes and image storage can communicate with each other.

1. An independent data network can be used to avoid network congestion and improve transfer efficiencies.

2. If not set, management networks will be used by default.`,
              })}
            </ReactMarkdown>
          }
          size="m"
        />
      </FieldStack>
    </div>
  );
};

export default React.memo(ConfigPart);
