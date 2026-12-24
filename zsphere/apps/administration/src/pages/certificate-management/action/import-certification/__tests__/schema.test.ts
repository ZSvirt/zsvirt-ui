import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it } from "vitest";

import { createImportCertificationSchema } from "../schema";

const intl = createMockIntl();

const invalidSubjectValues = [
  { field: "commonName", value: "中文", message: "仅支持输入英文大小写字母" },
  { field: "commonName", value: "a".repeat(65), message: "1~64" },
  {
    field: "organization",
    value: "not allowed",
    message: "仅支持输入英文大小写字母",
  },
  { field: "organization", value: "a".repeat(65), message: "1~64" },
  {
    field: "department",
    value: "not allowed",
    message: "仅支持输入英文大小写字母",
  },
  { field: "department", value: "a".repeat(65), message: "1~64" },
  { field: "province", value: "not allowed", message: "仅支持输入中文" },
  { field: "province", value: "a".repeat(129), message: "1~128" },
  { field: "city", value: "not allowed", message: "仅支持输入中文" },
  { field: "city", value: "a".repeat(129), message: "1~128" },
  { field: "email", value: "invalid-email", message: "输入内容不合法" },
];

const selfSignedValues = {
  importMode: "selfSigned" as const,
  httpRedirect: true,
  validTime: 1095,
  customizeCertInfo: true,
};

const thirdPartyValues = {
  ...selfSignedValues,
  importMode: "thirdParty" as const,
  certFile: "-----BEGIN CERTIFICATE-----content-----END CERTIFICATE-----",
  certPrivatekey: "-----BEGIN PRIVATE KEY-----content-----END PRIVATE KEY-----",
  certChain: "",
};

describe("import certification schema", () => {
  it.each(invalidSubjectValues)(
    "validates visible $field and retains its value when hidden ($message)",
    ({ field, value, message }) => {
      const schema = createImportCertificationSchema(intl);
      const visibleValues = { ...selfSignedValues, [field]: value };
      const visibleResult = schema.safeParse(visibleValues);

      expect(visibleResult.success).toBe(false);
      expect(visibleResult.error?.issues).toEqual([
        expect.objectContaining({
          path: [field],
          message: expect.stringContaining(message),
        }),
      ]);

      const hiddenValues = { ...visibleValues, customizeCertInfo: false };
      expect(schema.parse(hiddenValues)).toEqual(hiddenValues);
      expect(schema.safeParse(visibleValues)).toEqual(visibleResult);
    },
  );

  it.each(invalidSubjectValues)(
    "ignores hidden $field when custom information is unset ($message)",
    ({ field, value }) => {
      const values = {
        ...selfSignedValues,
        customizeCertInfo: undefined,
        [field]: value,
      };

      expect(createImportCertificationSchema(intl).parse(values)).toEqual(
        values,
      );
    },
  );

  it.each(invalidSubjectValues)(
    "preserves $field after switching to third-party certificates ($message)",
    ({ field, value }) => {
      const schema = createImportCertificationSchema(intl);
      const values = { ...thirdPartyValues, [field]: value };

      expect(schema.parse(values)).toEqual(values);
      expect(
        schema.safeParse({ ...values, importMode: "selfSigned" }).success,
      ).toBe(false);
    },
  );

  it("reports only PEM errors in third-party mode with invalid retained subjects", () => {
    const result = createImportCertificationSchema(intl).safeParse({
      ...thirdPartyValues,
      certFile: "invalid",
      certPrivatekey: "invalid",
      commonName: "中文",
      organization: "not allowed",
      department: "not allowed",
      province: "not allowed",
      city: "not allowed",
      email: "invalid-email",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([
      ["certFile"],
      ["certPrivatekey"],
    ]);
  });

  it("preserves all submission fields without trimming or dropping hidden values", () => {
    const schema = createImportCertificationSchema(intl);
    const values = {
      ...selfSignedValues,
      httpRedirect: false,
      validTime: "365",
      commonName: "host.example.com",
      organization: "Example",
      department: "Engineering",
      country: "CN",
      province: "上海",
      city: "上海",
      email: "admin@example.com",
      certFile: " retained certificate ",
      certPrivatekey: " retained key ",
      certChain: " retained chain ",
    };

    expect(schema.parse(values)).toEqual(values);
    const hiddenValues = { ...values, customizeCertInfo: false };
    expect(schema.parse(hiddenValues)).toEqual(hiddenValues);
  });

  it("allows empty optional subjects and their existing length boundaries", () => {
    const schema = createImportCertificationSchema(intl);
    const emptySubjects = {
      ...selfSignedValues,
      commonName: "",
      organization: "",
      department: "",
      province: "",
      city: "",
      email: "",
    };

    expect(schema.parse(selfSignedValues)).toEqual(selfSignedValues);
    expect(schema.parse(emptySubjects)).toEqual(emptySubjects);
    const boundarySubjects = {
      ...emptySubjects,
      commonName: "a".repeat(64),
      organization: "a".repeat(64),
      department: "a".repeat(64),
      province: "中".repeat(128),
      city: "a".repeat(128),
    };
    expect(schema.parse(boundarySubjects)).toEqual(boundarySubjects);
  });

  it("keeps third-party certificate required and format validation", () => {
    const schema = createImportCertificationSchema(intl);

    expect(() =>
      schema.parse({
        importMode: "thirdParty",
        httpRedirect: true,
        validTime: 1095,
        certFile: "",
        certPrivatekey: "",
      }),
    ).toThrow("输入内容不能为空");

    expect(() =>
      schema.parse({
        importMode: "thirdParty",
        httpRedirect: true,
        validTime: 1095,
        certFile: "invalid",
        certPrivatekey: "invalid",
      }),
    ).toThrow("证书内容格式不正确。");

    expect(
      schema.parse({
        importMode: "thirdParty",
        httpRedirect: true,
        validTime: 1095,
        certFile: "-----BEGIN CERTIFICATE-----content-----END CERTIFICATE-----",
        certPrivatekey:
          "-----BEGIN PRIVATE KEY-----content-----END PRIVATE KEY-----",
        certChain: "",
      }),
    ).toMatchObject({
      importMode: "thirdParty",
      httpRedirect: true,
    });
  });

  it("keeps self-signed custom certificate info validation", () => {
    const schema = createImportCertificationSchema(intl);

    expect(() =>
      schema.parse({
        importMode: "selfSigned",
        httpRedirect: true,
        validTime: 1095,
        customizeCertInfo: true,
        commonName: "中文",
      }),
    ).toThrow("仅支持输入英文大小写字母");

    expect(() =>
      schema.parse({
        importMode: "selfSigned",
        httpRedirect: true,
        validTime: 1095,
        customizeCertInfo: true,
        commonName: "localhost",
        province: "a".repeat(129),
      }),
    ).toThrow("输入内容需在1~128字符范围内");

    expect(
      schema.parse({
        importMode: "selfSigned",
        httpRedirect: false,
        validTime: 365,
        customizeCertInfo: true,
        commonName: "localhost",
        organization: "example",
        country: "CN",
        email: "admin@example.com",
      }),
    ).toMatchObject({
      importMode: "selfSigned",
      httpRedirect: false,
      validTime: 365,
    });
  });
});
