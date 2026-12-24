import { useMutation } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  createDeploySchema,
  getDefaultDeployValues,
  type DeployServiceFormValues,
} from "../deployment-schema";
import { CHECK_IP_AVAILABILITY } from "../queries";
import type { PlatformServiceCardState } from "../types";
import { PlatformServiceDeployForm } from "./platform-service-deploy-form";

interface PlatformServiceDeployDialogProps {
  busy: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: DeployServiceFormValues) => Promise<unknown>;
  service: PlatformServiceCardState;
  serviceName: string;
}

interface CheckIpAvailabilityMutationData {
  checkIpAvailability?: {
    available?: boolean | null;
  } | null;
}

interface CheckIpAvailabilityMutationVariables {
  input: {
    ip: string;
    l3NetworkUuid: string;
  };
}

export function PlatformServiceDeployDialog({
  busy,
  open,
  onOpenChange,
  onSubmit,
  service,
  serviceName,
}: PlatformServiceDeployDialogProps) {
  const intl = useIntl();
  const [remoteValidateIp] = useMutation<
    CheckIpAvailabilityMutationData,
    CheckIpAvailabilityMutationVariables
  >(CHECK_IP_AVAILABILITY);
  const defaultValues = useMemo<DeployServiceFormValues>(
    () => getDefaultDeployValues(service, serviceName),
    [service, serviceName],
  );
  const wasOpenRef = useRef(false);
  const baseResolver = useMemo(
    () =>
      zodResolver(
        createDeploySchema(intl),
      ) as unknown as Resolver<DeployServiceFormValues>,
    [intl],
  );
  const resolver = useCallback<Resolver<DeployServiceFormValues>>(
    async (values, context, options) => {
      const result = await baseResolver(values, context, options);

      if (Object.keys(result.errors).length > 0) {
        return result;
      }

      const ipAddress = values.ipAddress?.trim();
      const l3NetworkUuid = values.l3Networks[0]?.uuid;

      if (!ipAddress || !l3NetworkUuid) {
        return result;
      }

      const { data } = await remoteValidateIp({
        variables: {
          input: {
            ip: ipAddress,
            l3NetworkUuid,
          },
        },
      });

      if (data?.checkIpAvailability?.available === false) {
        return {
          values: {},
          errors: {
            ...result.errors,
            ipAddress: {
              type: "validate",
              message: intl.formatMessage({
                id: "platformService.validation.ipv4Occupied",
                defaultMessage: "IP 地址已被占用。",
              }),
            },
          },
        };
      }

      return result;
    },
    [baseResolver, intl, remoteValidateIp],
  );
  const form = useForm<DeployServiceFormValues>({
    resolver,
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      form.reset(defaultValues);
    }
    wasOpenRef.current = open;
  }, [defaultValues, form, open]);

  const packageRequiredMessage = intl.formatMessage(
    {
      id: "platformService.deploymentDrawer.packageRequired",
      defaultMessage: "请先上传 {serviceName} 安装包，再继续部署服务。",
    },
    { serviceName },
  );

  const handleSubmit = async (values: DeployServiceFormValues) => {
    if (!service.packageUuid) {
      throw new Error(packageRequiredMessage);
    }
    await onSubmit(values);
  };

  return (
    <DialogForm
      visible={open}
      setVisible={onOpenChange}
      title={intl.formatMessage(
        {
          id: "platformService.deployDialog.title",
          defaultMessage: "部署 {serviceName}",
        },
        { serviceName },
      )}
      form={dialogForm}
      alertType="warning"
      alertMessage={!service.packageUuid ? packageRequiredMessage : undefined}
      cancelText={intl.formatMessage({
        id: "common.cancel",
        defaultMessage: "取消",
      })}
      confirmText={intl.formatMessage({
        id: "platformService.action.deploy",
        defaultMessage: "部署",
      })}
      confirmLoading={busy}
      onOk={handleSubmit}
    >
      <PlatformServiceDeployForm
        form={form}
        open={open}
        packageUuid={service.packageUuid}
      />
    </DialogForm>
  );
}
