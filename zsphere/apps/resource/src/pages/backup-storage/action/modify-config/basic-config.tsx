import { FormItem, FormLabel } from "@zstack/design";
import { FieldStack, InputField, TextareaField } from "@zstack/form";
import { renderType } from "@zstack/virtualization-resource/src/pages/backup-storage/components/common";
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

const BasicPart: React.FC<IProps> = ({ form, current }) => {
  const intl = useIntl();
  const { type, zone } = current || {};

  return (
    <div className={style.card}>
      <div className={style.title}>
        <div className={style.rect} />
        <div className={style.text}>
          {intl.formatMessage({ id: "basic.info", defaultMessage: "Basic Info" })}
        </div>
      </div>
      <FieldStack>
        <InputField
          form={form}
          name="name"
          label={intl.formatMessage({ id: "name", defaultMessage: "Name" })}
          required
          size="m"
        />
        <TextareaField
          form={form}
          name="description"
          label={intl.formatMessage({
            id: "description",
            defaultMessage: "Description",
          })}
          rows={3}
          limit={2000}
          size="m"
        />
        <FormItem className="flex flex-row gap-2">
          <FormLabel
            className="mt-[5px] flex"
            info={
              <ReactMarkdown>
                {intl.formatMessage({
                  id: "backupStorage.field.type.tooltip",
                  defaultMessage: `### Type

- Standalone Image Storage: Store image files through image slices and support incremental storage.

- Distributed Image Storage: Store image files through distributed block storage.`,
                })}
              </ReactMarkdown>
            }
          >
            {intl.formatMessage({
              id: "backupStorage.type",
              defaultMessage: "Type",
            })}
          </FormLabel>
          <div className="flex min-h-8 items-center text-neutral-700">
            {renderType(type!, intl)}
          </div>
        </FormItem>
        <FormItem className="flex flex-row gap-2">
          <FormLabel className="mt-[5px] flex">
            {intl.formatMessage({
              id: "data.center",
              defaultMessage: " Data Center",
            })}
          </FormLabel>
          <div className="flex min-h-8 items-center text-neutral-700">
            {zone?.name}
          </div>
        </FormItem>
      </FieldStack>
    </div>
  );
};

export default React.memo(BasicPart);
