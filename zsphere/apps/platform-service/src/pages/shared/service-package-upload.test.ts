import { describe, expect, it } from "vitest";

import {
  buildServicePackageUploadPayload,
  createLocalPackageUploadUrl,
} from "./service-package-upload";

describe("service package upload payload", () => {
  it("builds URL upload payload without local file token leakage", () => {
    expect(
      buildServicePackageUploadPayload({
        uploadMethod: "url",
        url: " https://downloads.example.local/zcenter.qcow2 ",
        localFileName: "zcenter-local.qcow2",
      }),
    ).toEqual({
      uploadMethod: "url",
      url: "https://downloads.example.local/zcenter.qcow2",
      localFileName: undefined,
    });
  });

  it("builds local upload payload with an upload URL and a display file name", () => {
    expect(
      buildServicePackageUploadPayload({
        uploadMethod: "local",
        localFileName: "zlr-service.qcow2",
      }),
    ).toEqual({
      uploadMethod: "local",
      url: "upload://zlr-service.qcow2",
      localFileName: "zlr-service.qcow2",
    });
  });

  it("does not double-prefix local upload URLs", () => {
    expect(createLocalPackageUploadUrl("upload://zcenter-service.qcow2")).toBe(
      "upload://zcenter-service.qcow2",
    );
  });
});
