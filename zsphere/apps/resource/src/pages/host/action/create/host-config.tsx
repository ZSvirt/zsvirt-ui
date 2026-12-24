import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
  Input,
} from "@zstack/design";
import {
  FieldStack,
  InputField,
  InputPasswordField,
  RadioGroupField,
} from "@zstack/form";
import { ZSVForm } from "@zstack/zsphere-components";
import type { FC } from "react";
import React from "react";
import type { UseFormReturn } from "react-hook-form";
import { useWatch } from "react-hook-form";
import { useIntl } from "react-intl";

import type { HostCreateFormValues } from "./schema";

const { Card } = ZSVForm;

const IpRangeField: FC<{ form: UseFormReturn<HostCreateFormValues> }> = ({
  form,
}) => {
  const intl = useIntl();

  return (
    <div className="flex flex-row gap-2">
      <div className="box-border flex h-8 w-40 min-w-40 items-center gap-1 text-sm text-neutral-600">
        <span>
          {intl.formatMessage({
            id: "ipRange",
            defaultMessage: "IP Range",
          })}
        </span>
        <span className="text-danger-500">*</span>
      </div>
      <div className="flex flex-col">
        <div className="flex items-start gap-2">
          <FormField
            control={form.control}
            name="startIp"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value ?? ""}
                    className="w-[160px]"
                  />
                </FormControl>
                <FormMessage className="w-[160px]" />
              </FormItem>
            )}
          />
          <span className="flex h-8 items-center text-neutral-500">-</span>
          <FormField
            control={form.control}
            name="endIp"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value ?? ""}
                    className="w-[160px]"
                  />
                </FormControl>
                <FormMessage className="w-[160px]" />
              </FormItem>
            )}
          />
        </div>
      </div>
    </div>
  );
};

const HostConfig: FC<{ form: UseFormReturn<HostCreateFormValues> }> = ({
  form,
}) => {
  const intl = useIntl();
  const addMode = useWatch({ control: form.control, name: "addMode" });

  return (
    <Card
      title={intl.formatMessage({
        id: "host.info",
        defaultMessage: "Host Info",
      })}
    >
      <FieldStack>
        <RadioGroupField
          form={form}
          name="addMode"
          label={intl.formatMessage({
            id: "addMode",
            defaultMessage: "Addition Method",
          })}
          required
          options={[
            {
              value: "single",
              label: intl.formatMessage({
                id: "single",
                defaultMessage: "Single",
              }),
            },
            {
              value: "batch",
              label: intl.formatMessage({
                id: "batch",
                defaultMessage: "Batch",
              }),
            },
          ]}
        />

        {addMode === "batch" ? (
          <IpRangeField form={form} />
        ) : (
          <InputField
            form={form}
            name="managementIp"
            label={intl.formatMessage({
              id: "ipAdress",
              defaultMessage: "IP Address",
            })}
            inputTooltip={intl.formatMessage(
              {
                id: "host.field.hostIp.hover",
                defaultMessage: "Sample: {ip}",
              },
              {
                ip: "192.168.0.100",
              },
            )}
            required
            size="l"
          />
        )}

        <InputField
          form={form}
          label={intl.formatMessage({
            id: "sshPort",
            defaultMessage: "SSH Port",
          })}
          name="sshPort"
          required
          className="w-[160px]"
        />
        <InputField
          form={form}
          label={intl.formatMessage({
            id: "ssh.username",
            defaultMessage: "SSH Username",
          })}
          name="username"
          required
          size="l"
        />

        <InputPasswordField
          form={form}
          label={intl.formatMessage({
            id: "ssh.password",
            defaultMessage: "SSH Password",
          })}
          name="password"
          required
          size="l"
        />
      </FieldStack>
    </Card>
  );
};

export default HostConfig;
