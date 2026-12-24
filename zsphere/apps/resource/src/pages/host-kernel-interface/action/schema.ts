import {
  commonDescriptionString,
  commonNameString,
  requiredString,
  type IntlLike,
} from "@zstack/form";
import { isIP, isValidNetMask, ipToInt } from "@zstack/zsphere-utils";
import { z } from "zod";

export const createHostKernelInterfaceUpdateSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl),
  });

export type HostKernelInterfaceUpdateValues = z.infer<
  ReturnType<typeof createHostKernelInterfaceUpdateSchema>
>;

interface HostKernelInterfaceIpRange {
  startIp?: string | null;
  endIp?: string | null;
}

interface HostKernelInterfaceConfigSchemaOptions {
  isDefault?: boolean;
  invalidAddresses?: string[];
  ipRanges?: HostKernelInterfaceIpRange[];
  currentIp?: string;
  validateIpAvailability?: (ip: string) => Promise<boolean>;
}

export const createHostKernelInterfaceConfigSchema = (
  intl: IntlLike,
  {
    isDefault = false,
    invalidAddresses = [],
    ipRanges = [],
    currentIp,
    validateIpAvailability,
  }: HostKernelInterfaceConfigSchemaOptions = {},
) =>
  z
    .object({
      name: commonNameString(intl),
      description: commonDescriptionString(intl),
      trafficTypes: z.array(z.string()).default([]),
      requiredIp: z.string().default(""),
      netmask: z.string().default(""),
    })
    .superRefine(async (values, ctx) => {
      if (isDefault) {
        return;
      }

      const requiredIpSchema = requiredString(intl);
      const requiredIpResult = requiredIpSchema.safeParse(values.requiredIp);
      if (!requiredIpResult.success) {
        ctx.addIssue({
          code: "custom",
          path: ["requiredIp"],
          message:
            requiredIpResult.error.issues[0]?.message ??
            intl.formatMessage({
              id: "global.field.validator.input.required",
              defaultMessage: "输入内容不能为空",
            }),
        });
        return;
      }

      if (!isIP(values.requiredIp, 4)) {
        ctx.addIssue({
          code: "custom",
          path: ["requiredIp"],
          message: intl.formatMessage({
            id: "vpc.field.requiredIp.validator.format",
            defaultMessage: "无效的IP地址",
          }),
        });
        return;
      }

      if (invalidAddresses.includes(values.requiredIp)) {
        ctx.addIssue({
          code: "custom",
          path: ["requiredIp"],
          message: intl.formatMessage({
            id: "hostKernelInterface.field.requiredIp.validator.gateway.message",
            defaultMessage: "IP地址不能是网络地址、网关地址、广播地址",
          }),
        });
        return;
      }

      const valueInt = ipToInt(values.requiredIp);
      const isInIpRanges =
        ipRanges.length === 0 ||
        ipRanges.some(({ startIp, endIp }) => {
          if (!startIp || !endIp) {
            return false;
          }
          return valueInt >= ipToInt(startIp) && valueInt <= ipToInt(endIp);
        });

      if (!isInIpRanges) {
        ctx.addIssue({
          code: "custom",
          path: ["requiredIp"],
          message: intl.formatMessage({
            id: "hostKernelInterface.field.requiredIp.validator.cidr.message",
            defaultMessage: "IP地址不在子网中",
          }),
        });
        return;
      }

      if (values.requiredIp !== currentIp && validateIpAvailability) {
        try {
          if (!(await validateIpAvailability(values.requiredIp))) {
            ctx.addIssue({
              code: "custom",
              path: ["requiredIp"],
              message: intl.formatMessage({
                id: "hostKernelInterface.field.requiredIp.validator.occupied",
                defaultMessage: "IP地址已被占用",
              }),
            });
          }
        } catch (cause) {
          console.error(
            "[HostKernelInterface] IP availability request failed",
            {
              errorType:
                cause instanceof Error ? cause.constructor.name : typeof cause,
            },
          );
          ctx.addIssue({
            code: "custom",
            path: ["requiredIp"],
            message: intl.formatMessage({
              id: "common.validationFailed",
              defaultMessage: "验证失败",
            }),
            params: { cause },
          });
        }
      }

      const netmaskResult = requiredString(intl).safeParse(values.netmask);
      if (!netmaskResult.success) {
        ctx.addIssue({
          code: "custom",
          path: ["netmask"],
          message:
            netmaskResult.error.issues[0]?.message ??
            intl.formatMessage({
              id: "global.field.validator.input.required",
              defaultMessage: "输入内容不能为空",
            }),
        });
        return;
      }

      if (!isValidNetMask(values.netmask)) {
        ctx.addIssue({
          code: "custom",
          path: ["netmask"],
          message: intl.formatMessage({
            id: "l3Network.field.netmask.validator.format",
            defaultMessage: "无效的子网掩码",
          }),
        });
      }
    });

export type HostKernelInterfaceConfigValues = z.infer<
  ReturnType<typeof createHostKernelInterfaceConfigSchema>
>;
