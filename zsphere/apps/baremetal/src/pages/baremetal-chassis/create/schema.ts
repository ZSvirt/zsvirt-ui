import {
  commonDescriptionString,
  commonNameString,
  requiredString,
  type IntlLike,
} from "@zstack/form";
import { isIP, isUint } from "@zstack/zsphere-utils";
import { z } from "zod";

import { ipToInt } from "../utils";

const selectRequiredString = (intl: IntlLike) =>
  requiredString(intl, {
    id: "global.field.validator.select.required",
    defaultMessage: "选择不能为空",
  });

const optionalString = z.string().optional();

const uploadFieldSchema = (intl: IntlLike) =>
  z.any().superRefine((value, ctx) => {
    const fileList = value?.fileList;
    if (!Array.isArray(fileList) || fileList.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: intl.formatMessage({
          id: "user.field.templateImport.validator.format",
          defaultMessage: "文件不能为空",
        }),
      });
    }
  });

export const createBaremetalChassisImportSchema = (intl: IntlLike) =>
  z.object({
    dragger: uploadFieldSchema(intl),
  });

export type BaremetalChassisImportFormValues = z.infer<
  ReturnType<typeof createBaremetalChassisImportSchema>
>;

export const createBaremetalChassisManualSchema = (intl: IntlLike) =>
  z
    .object({
      name: commonNameString(intl),
      description: commonDescriptionString(intl).optional(),
      clusterUuid: selectRequiredString(intl),
      type: z.enum(["ip", "range"]),
      ipmiAddress: optionalString,
      startIpmiAddress: optionalString,
      endIpmiAddress: optionalString,
      ipmiPort: z
        .union([z.number(), z.string()])
        .superRefine((value, ctx) => {
          const newValue = `${value ?? ""}`.trim();

          if (!newValue) {
            ctx.addIssue({
              code: "custom",
              message: intl.formatMessage({
                id: "baremetalChassis.field.ipmiPort.validator.required",
                defaultMessage: "请填写IPMI端口",
              }),
            });
            return;
          }

          if (!isUint(newValue)) {
            ctx.addIssue({
              code: "custom",
              message: intl.formatMessage({
                id: "baremetalChassis.field.ipmiPort.validator.format",
                defaultMessage: "IPMI端口格式错误",
              }),
            });
          }
        })
        .transform((value) => Number(`${value}`.trim())),
      ipmiUsername: requiredString(intl),
      ipmiPassword: requiredString(intl),
      restartAfterAdding: z.boolean().default(false),
    })
    .superRefine((value, ctx) => {
      if (value.type === "ip") {
        const ipmiAddress = value.ipmiAddress?.trim();
        if (!ipmiAddress) {
          ctx.addIssue({
            code: "custom",
            path: ["ipmiAddress"],
            message: intl.formatMessage({
              id: "bareMetalNode.field.management.ip.validator.required",
              defaultMessage: "IPMI地址不能为空",
            }),
          });
          return;
        }
        if (!isIP(ipmiAddress)) {
          ctx.addIssue({
            code: "custom",
            path: ["ipmiAddress"],
            message: intl.formatMessage({
              id: "bareMetalNode.field.start.ip.validator.format",
              defaultMessage: "IP格式错误",
            }),
          });
        }
        return;
      }

      const startIpmiAddress = value.startIpmiAddress?.trim();
      const endIpmiAddress = value.endIpmiAddress?.trim();

      if (!startIpmiAddress) {
        ctx.addIssue({
          code: "custom",
          path: ["startIpmiAddress"],
          message: intl.formatMessage({
            id: "bareMetalNode.field.start.ip.validator.required",
            defaultMessage: "请填写IPMI结束地址",
          }),
        });
      } else if (!isIP(startIpmiAddress)) {
        ctx.addIssue({
          code: "custom",
          path: ["startIpmiAddress"],
          message: intl.formatMessage({
            id: "bareMetalNode.field.start.ip.validator.format",
            defaultMessage: "IP格式错误",
          }),
        });
      }

      if (!endIpmiAddress) {
        ctx.addIssue({
          code: "custom",
          path: ["endIpmiAddress"],
          message: intl.formatMessage({
            id: "bareMetalNode.field.ipmi.end.address.validator.required",
            defaultMessage: "请填写IPMI结束地址",
          }),
        });
        return;
      }

      if (!isIP(endIpmiAddress)) {
        ctx.addIssue({
          code: "custom",
          path: ["endIpmiAddress"],
          message: intl.formatMessage({
            id: "bareMetalNode.field.end.ipmi.address.validator.format",
            defaultMessage: "IPMI地址格式错误",
          }),
        });
        return;
      }

      if (!startIpmiAddress || !isIP(startIpmiAddress)) {
        return;
      }

      const count = ipToInt(endIpmiAddress) - ipToInt(startIpmiAddress) + 1;
      if (count <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["endIpmiAddress"],
          message: intl.formatMessage({
            id: "bareMetalNode.field.end.ipmi.address.validator.range",
            defaultMessage: "无效的IP范围",
          }),
        });
      } else if (count > 500) {
        ctx.addIssue({
          code: "custom",
          path: ["endIpmiAddress"],
          message: intl.formatMessage({
            id: "bareMetalNode.field.end.ipmi.address.validator.count",
            defaultMessage: "数量不能超过500",
          }),
        });
      }
    });

export type BaremetalChassisManualFormValues = z.infer<
  ReturnType<typeof createBaremetalChassisManualSchema>
>;
