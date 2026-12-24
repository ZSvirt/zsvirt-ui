import {
  commonNameString,
  longDescriptionString,
  requiredString,
  uniqueResourceName,
  type IntlLike,
} from "@zstack/form";
import { ResourceQueryType } from "@zstack/zsphere-types";
import { ipToInt, isIP, isPort } from "@zstack/zsphere-utils";
import { z } from "zod";

const stringValue = z.preprocess(
  (value) => (value == null ? "" : String(value)),
  z.string(),
);

const tagSchema = z.object({ uuid: z.string() }).passthrough();

const addIpIssue = (
  ctx: z.RefinementCtx,
  path: string,
  value: string,
  messages: {
    required: string;
    format: string;
  },
) => {
  if (!value.trim()) {
    ctx.addIssue({
      code: "custom",
      path: [path],
      message: messages.required,
    });
    return false;
  }

  if (!isIP(value)) {
    ctx.addIssue({
      code: "custom",
      path: [path],
      message: messages.format,
    });
    return false;
  }

  return true;
};

export const createHostCreateSchema = (intl: IntlLike) => {
  const requiredMessage = intl.formatMessage({
    id: "global.field.validator.input.required",
    defaultMessage: "输入内容不能为空",
  });
  const ipFormatMessage = intl.formatMessage({
    id: "host.field.hostIp.validator.format",
    defaultMessage: "IP格式错误",
  });

  return z
    .object({
      name: commonNameString(intl).and(
        uniqueResourceName(
          intl,
          ResourceQueryType.Host,
          undefined,
          intl.formatMessage({
            id: "host.field.name.validator.duplicate",
            defaultMessage: "已存在相同名称的主机",
          }),
          true,
        ),
      ),
      description: longDescriptionString(intl).optional(),
      clusterUuid: requiredString(intl, {
        id: "global.field.validator.select.required",
        defaultMessage: "选择不能为空",
      }),
      tags: z.array(tagSchema).default([]),
      addMode: z.enum(["single", "batch"]).default("single"),
      managementIp: stringValue.default(""),
      startIp: stringValue.default(""),
      endIp: stringValue.default(""),
      sshPort: stringValue
        .refine((value) => value.trim().length > 0, {
          message: requiredMessage,
        })
        .refine((value) => isPort(value), {
          message: intl.formatMessage({
            id: "host.field.sshPort.validator.format",
            defaultMessage: "SSH端口格式错误",
          }),
        }),
      username: requiredString(intl),
      password: requiredString(intl),
      iommu: z.boolean().default(false),
      ept: z.boolean().default(true),
    })
    .superRefine((values, ctx) => {
      if (values.addMode === "single") {
        addIpIssue(ctx, "managementIp", values.managementIp, {
          required: requiredMessage,
          format: ipFormatMessage,
        });
        return;
      }

      const startValid = addIpIssue(ctx, "startIp", values.startIp, {
        required: requiredMessage,
        format: intl.formatMessage({
          id: "host.field.startIp.validator.format",
          defaultMessage: "IP格式错误",
        }),
      });
      const endValid = addIpIssue(ctx, "endIp", values.endIp, {
        required: requiredMessage,
        format: intl.formatMessage({
          id: "host.field.endIp.validator.format",
          defaultMessage: "IP格式错误",
        }),
      });

      if (
        startValid &&
        endValid &&
        Math.abs(ipToInt(values.endIp) - ipToInt(values.startIp)) >= 500
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["endIp"],
          message: intl.formatMessage({
            id: "host.field.endIp.validator.rangeSize",
            defaultMessage: "一次最多添加500台物理机",
          }),
        });
      }
    });
};

export const createHostEditConfigSchema = (
  intl: IntlLike,
  originName?: string,
) =>
  z.object({
    name: commonNameString(intl).and(
      uniqueResourceName(
        intl,
        ResourceQueryType.Host,
        originName,
        intl.formatMessage({
          id: "host.field.name.validator.duplicate",
          defaultMessage: "已存在相同名称的主机",
        }),
        true,
      ),
    ),
    description: longDescriptionString(intl).default(""),
    iommu: z.boolean().default(false),
    ept: z.boolean().default(true),
  });

export type HostCreateFormValues = z.infer<
  ReturnType<typeof createHostCreateSchema>
>;
export type HostEditConfigFormValues = z.infer<
  ReturnType<typeof createHostEditConfigSchema>
>;
