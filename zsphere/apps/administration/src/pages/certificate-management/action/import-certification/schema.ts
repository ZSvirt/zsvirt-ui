import { type IntlLike, requiredString } from "@zstack/form";
import { z } from "zod";

const CERTIFICATE_REGEXP =
  /^-----BEGIN CERTIFICATE-----.+-----END CERTIFICATE-----$/s;
const PRIVATE_KEY_REGEXP =
  /^-----BEGIN .*PRIVATE KEY-----.+-----END .*PRIVATE KEY-----$/s;
const CERT_INFO_REGEXP = /^[\da-zA-Z~`@#$%^&*()\-_+={}[\]|:;'<>.?/]*$/;
const CERT_LOCATION_REGEXP =
  /^[\da-zA-Z\u4e00-\u9fa5~`@#$%^&*()\-_+={}[\]|:;'<>.?/]*$/;

const lengthRangeMessage = (intl: IntlLike, min: number, max: number) =>
  intl.formatMessage(
    {
      id: "global.field.validator.lengthRange",
      defaultMessage: "输入内容需在{min}~{max}字符范围内",
    },
    { min, max },
  );

const optionalLengthPatternString = (
  intl: IntlLike,
  min: number,
  max: number,
  pattern: RegExp,
  patternMessage: { id: string; defaultMessage: string },
) =>
  z
    .string()
    .optional()
    .refine((value) => !value || (value.length >= min && value.length <= max), {
      message: lengthRangeMessage(intl, min, max),
    })
    .refine((value) => !value || pattern.test(value), {
      message: intl.formatMessage(patternMessage),
    });

const createCertInfoSchema = (intl: IntlLike) =>
  z.object({
    commonName: optionalLengthPatternString(intl, 1, 64, CERT_INFO_REGEXP, {
      id: "cert.field.name.validator",
      defaultMessage:
        "仅支持输入英文大小写字母、数字和以下特殊字符：~`@#$%^&*()-_+={}[]|:;'<>.?/",
    }),
    organization: optionalLengthPatternString(intl, 1, 64, CERT_INFO_REGEXP, {
      id: "cert.field.name.validator",
      defaultMessage:
        "仅支持输入英文大小写字母、数字和以下特殊字符：~`@#$%^&*()-_+={}[]|:;'<>.?/",
    }),
    department: optionalLengthPatternString(intl, 1, 64, CERT_INFO_REGEXP, {
      id: "cert.field.name.validator",
      defaultMessage:
        "仅支持输入英文大小写字母、数字和以下特殊字符：~`@#$%^&*()-_+={}[]|:;'<>.?/",
    }),
    country: z.string().optional(),
    province: optionalLengthPatternString(intl, 1, 128, CERT_LOCATION_REGEXP, {
      id: "cert.field.province.city.validator",
      defaultMessage:
        "仅支持输入中文、英文大小写字母、数字和以下特殊字符：~`@#$%^&*()-_+={}[]|:;'<>.?/",
    }),
    city: optionalLengthPatternString(intl, 1, 128, CERT_LOCATION_REGEXP, {
      id: "cert.field.province.city.validator",
      defaultMessage:
        "仅支持输入中文、英文大小写字母、数字和以下特殊字符：~`@#$%^&*()-_+={}[]|:;'<>.?/",
    }),
    email: z
      .string()
      .optional()
      .refine(
        (value) => !value || z.string().email().safeParse(value).success,
        {
          message: intl.formatMessage({
            id: "cert.field.email.validator",
            defaultMessage: "输入内容不合法",
          }),
        },
      ),
  });

export const createImportCertificationSchema = (intl: IntlLike) =>
  z
    .object({
      importMode: z.enum(["thirdParty", "selfSigned"]),
      httpRedirect: z.boolean(),
      validTime: z.union([z.number(), z.string()]),
      certFile: z.string().optional(),
      certPrivatekey: z.string().optional(),
      certChain: z.string().optional(),
      customizeCertInfo: z.boolean().optional(),
      commonName: z.string().optional(),
      organization: z.string().optional(),
      department: z.string().optional(),
      country: z.string().optional(),
      province: z.string().optional(),
      city: z.string().optional(),
      email: z.string().optional(),
    })
    .superRefine((values, ctx) => {
      if (values.importMode === "selfSigned" && values.customizeCertInfo) {
        const certInfoResult = createCertInfoSchema(intl).safeParse(values);

        if (!certInfoResult.success) {
          for (const issue of certInfoResult.error.issues) {
            ctx.addIssue(issue);
          }
        }
      }

      if (values.importMode !== "thirdParty") {
        return;
      }

      const certFileResult = requiredString(intl)
        .refine((value) => CERTIFICATE_REGEXP.test(value.trim()), {
          message: intl.formatMessage({
            id: "cert.field.pubkey.validator",
            defaultMessage: "证书内容格式不正确。",
          }),
        })
        .safeParse(values.certFile ?? "");

      if (!certFileResult.success) {
        for (const issue of certFileResult.error.issues) {
          ctx.addIssue({ ...issue, path: ["certFile"] });
        }
      }

      const certPrivatekeyResult = requiredString(intl)
        .refine((value) => PRIVATE_KEY_REGEXP.test(value.trim()), {
          message: intl.formatMessage({
            id: "cert.field.privatekey.validator",
            defaultMessage: "私钥内容格式不正确。",
          }),
        })
        .safeParse(values.certPrivatekey ?? "");

      if (!certPrivatekeyResult.success) {
        for (const issue of certPrivatekeyResult.error.issues) {
          ctx.addIssue({ ...issue, path: ["certPrivatekey"] });
        }
      }
    });

export type ImportCertificationFormValues = z.infer<
  ReturnType<typeof createImportCertificationSchema>
>;
