import {
  commonDescriptionString,
  commonNameString,
  requiredString,
  type IntlLike,
} from "@zstack/form";
import { ImagePlatform, ScriptType } from "@zstack/zsphere-types";
import { isInteger as _isInteger } from "lodash-es";
import { z } from "zod";

export const maxNumOfCustomParam = 20;

const renderParamSchema = (intl: IntlLike) =>
  z.object({
    key: requiredString(intl)
      .min(
        1,
        intl.formatMessage({
          id: "global.field.validator.input.required",
          defaultMessage: "输入内容不能为空",
        }),
      )
      .max(
        64,
        intl.formatMessage(
          {
            id: "global.field.validator.lengthRange",
            defaultMessage: "输入内容需在{min}~{max}字符范围内",
          },
          { min: 1, max: 64 },
        ),
      )
      .regex(
        /^[a-zA-Z0-9_-]+$/,
        intl.formatMessage({
          id: "script.field.renderParams.key.validator.format",
          defaultMessage:
            '输入内容只能包含英文字母、数字和以下英文字符 "-"、"_"',
        }),
      ),
    value: requiredString(intl)
      .min(
        1,
        intl.formatMessage({
          id: "global.field.validator.input.required",
          defaultMessage: "输入内容不能为空",
        }),
      )
      .max(
        64,
        intl.formatMessage(
          {
            id: "global.field.validator.lengthRange",
            defaultMessage: "输入内容需在{min}~{max}字符范围内",
          },
          { min: 1, max: 64 },
        ),
      )
      .regex(
        /^[a-zA-Z0-9,;{}\-_.():+#$]*$/,
        intl.formatMessage({
          id: "script.field.renderParams.value.validator.format",
          defaultMessage:
            '输入内容只能包含英文字母、数字和以下英文字符：","、";"、"{"、"}"、"-"、"_"、"."、"("、")"、":"、"+"、"#","$"',
        }),
      ),
    description: z
      .string()
      .max(
        64,
        intl.formatMessage(
          {
            id: "global.field.validator.lengthRange",
            defaultMessage: "输入内容需在{min}~{max}字符范围内",
          },
          { min: 1, max: 64 },
        ),
      )
      .optional(),
  });

export const createScriptSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl),
    platform: z.nativeEnum(ImagePlatform),
    scriptType: z.nativeEnum(ScriptType),
    scriptContent: requiredString(intl),
    scriptTimeout: z
      .object({
        number: z.union([z.string(), z.number()]),
        unit: z.enum(["second", "minute", "hour"]),
      })
      .refine(
        (value) => {
          if (typeof value.number === "string" && value.number.trim() === "") {
            return false;
          }
          const numberValue = Number(value.number);
          return numberValue >= 0 && _isInteger(numberValue);
        },
        {
          message: intl.formatMessage({
            id: "script.field.scriptTimeout.validator.invalid",
            defaultMessage: "请输入大于等于0的整数",
          }),
        },
      ),
    renderParams: z.array(renderParamSchema(intl)).max(maxNumOfCustomParam),
  });

export type CreateScriptFormValues = z.infer<
  ReturnType<typeof createScriptSchema>
>;
