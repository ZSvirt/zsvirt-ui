import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it } from "vitest";

import { uploadMigrationPackageSchema } from "../schema";

const intl = createMockIntl();

describe("upload migration package schema", () => {
  it("requires URL when uploading by URL", () => {
    const schema = uploadMigrationPackageSchema(intl);

    expect(() =>
      schema.parse({
        uploadMethod: "url",
        url: "",
        installPath: "/zmigrate/package",
      }),
    ).toThrow("输入内容不能为空");
  });

  it("requires local file when uploading locally", () => {
    const schema = uploadMigrationPackageSchema(intl);

    expect(() =>
      schema.parse({
        uploadMethod: "local",
        installPath: "/zmigrate/package",
      }),
    ).toThrow("上传文件不能为空");
  });

  it("keeps URL package suffix validation", () => {
    const schema = uploadMigrationPackageSchema(intl);

    expect(() =>
      schema.parse({
        uploadMethod: "url",
        url: "http://example.com/package.bin",
        installPath: "/zmigrate/package",
      }),
    ).toThrow("安装包文件必须以 .tar.gz 结尾");
  });

  it("keeps local package suffix validation", () => {
    const schema = uploadMigrationPackageSchema(intl);

    expect(() =>
      schema.parse({
        uploadMethod: "local",
        dragger: new File(["package"], "package.bin"),
        installPath: "/zmigrate/package",
      }),
    ).toThrow("安装包文件必须以 .tar.gz 结尾");
  });

  it("keeps system path validation", () => {
    const schema = uploadMigrationPackageSchema(intl);

    expect(() =>
      schema.parse({
        uploadMethod: "url",
        url: "http://example.com/package.tar.gz",
        installPath: "/bin",
      }),
    ).toThrow("不能使用系统相关目录，请重新输入");
  });

  it("keeps a selected File intact for resumable uploads", () => {
    const file = new File(["package"], "ZMigrate-5.3.0.tar.gz");
    const values = uploadMigrationPackageSchema(intl).parse({
      uploadMethod: "local",
      dragger: file,
      installPath: "/zmigrate/package",
    });

    expect(values.dragger).toBe(file);
  });

  it.each([
    { dragger: { name: "package.tar.gz" } },
    { dragger: [new File(["package"], "package.tar.gz")] },
  ])("rejects a non-File local value: %j", ({ dragger }) => {
    expect(() =>
      uploadMigrationPackageSchema(intl).parse({
        uploadMethod: "local",
        dragger,
        installPath: "/zmigrate/package",
      }),
    ).toThrow("上传文件不能为空");
  });

  it("does not validate a hidden local field for URL uploads", () => {
    expect(() =>
      uploadMigrationPackageSchema(intl).parse({
        uploadMethod: "url",
        url: "http://example.com/package.tar.gz",
        dragger: { name: "invalid.bin" },
        installPath: "/zmigrate/package",
      }),
    ).not.toThrow();
  });
});
