import { createMockIntl } from "@zstack/form/testing";
import { describe, expect, it } from "vitest";

import { upgradeMigrationPackageSchema } from "../schema";

const intl = createMockIntl();

describe("upgrade migration package schema", () => {
  it("skips upload validations when existing package can be reused", () => {
    const schema = upgradeMigrationPackageSchema(intl, {
      canReexecute: true,
      validatePackageVersion: () => "版本不匹配",
    });

    expect(
      schema.parse({
        upgradeMethod: "useExisting",
        uploadMethod: "url",
      }),
    ).toEqual({
      upgradeMethod: "useExisting",
      uploadMethod: "url",
    });
  });

  it("requires upload fields when reuploading", () => {
    const schema = upgradeMigrationPackageSchema(intl, {
      canReexecute: true,
      validatePackageVersion: () => null,
    });

    expect(() =>
      schema.parse({
        upgradeMethod: "reupload",
        uploadMethod: "url",
        installPath: "",
        url: "",
      }),
    ).toThrow("输入内容不能为空");
  });

  it("keeps package version validation", () => {
    const schema = upgradeMigrationPackageSchema(intl, {
      canReexecute: false,
      validatePackageVersion: () => "安装包版本不正确",
    });

    expect(() =>
      schema.parse({
        uploadMethod: "url",
        installPath: "/zmigrate/package",
        url: "http://example.com/package.tar.gz",
      }),
    ).toThrow("安装包版本不正确");
  });

  it("keeps URL package suffix validation", () => {
    const schema = upgradeMigrationPackageSchema(intl, {
      canReexecute: false,
      validatePackageVersion: () => null,
    });

    expect(() =>
      schema.parse({
        uploadMethod: "url",
        installPath: "/zmigrate/package",
        url: "http://example.com/package.bin",
      }),
    ).toThrow("安装包文件必须以 .tar.gz 结尾");
  });

  it("keeps local package suffix validation", () => {
    const schema = upgradeMigrationPackageSchema(intl, {
      canReexecute: false,
      validatePackageVersion: () => null,
    });

    expect(() =>
      schema.parse({
        uploadMethod: "local",
        installPath: "/zmigrate/package",
        dragger: new File(["package"], "package.bin"),
      }),
    ).toThrow("安装包文件必须以 .tar.gz 结尾");
  });

  it("keeps local package version validation", () => {
    const schema = upgradeMigrationPackageSchema(intl, {
      canReexecute: false,
      validatePackageVersion: () => "安装包版本不正确",
    });

    expect(() =>
      schema.parse({
        uploadMethod: "local",
        installPath: "/zmigrate/package",
        dragger: new File(["package"], "ZMigrate-5.3.0.tar.gz"),
      }),
    ).toThrow("安装包版本不正确");
  });

  it("keeps the exact File and passes its name to version validation", () => {
    const names: string[] = [];
    const schema = upgradeMigrationPackageSchema(intl, {
      canReexecute: false,
      validatePackageVersion: (name) => {
        names.push(name);
        return null;
      },
    });
    const file = new File(["package"], "ZMigrate-5.3.0.tar.gz");

    expect(
      schema.parse({
        uploadMethod: "local",
        installPath: "/zmigrate/package",
        dragger: file,
      }).dragger,
    ).toBe(file);
    expect(names).toEqual([file.name]);
  });

  it("rejects a file-shaped object when reuploading", () => {
    const schema = upgradeMigrationPackageSchema(intl, {
      canReexecute: true,
      validatePackageVersion: () => null,
    });

    expect(() =>
      schema.parse({
        upgradeMethod: "reupload",
        uploadMethod: "local",
        installPath: "/zmigrate/package",
        dragger: { name: "ZMigrate-5.3.0.tar.gz" },
      }),
    ).toThrow("上传文件不能为空");
  });

  it("skips hidden invalid upload fields in Reexecute mode", () => {
    const schema = upgradeMigrationPackageSchema(intl, {
      canReexecute: true,
      validatePackageVersion: () => "安装包版本不正确",
    });

    expect(() =>
      schema.parse({
        upgradeMethod: "useExisting",
        uploadMethod: "local",
        installPath: "/bin",
        dragger: { name: "invalid.bin" },
      }),
    ).not.toThrow();
  });
});
