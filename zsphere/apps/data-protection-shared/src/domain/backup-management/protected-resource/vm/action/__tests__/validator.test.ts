import { VmInstanceState } from "@zstack/zsphere-types";
import type { BackupData, VmInstance } from "@zstack/zsphere-types/graphql";
import { describe, expect, it, vi } from "vitest";

import {
  verifyCreateBackupJob,
  verifyRemoteBackupEncryption,
} from "../validator";

vi.hoisted(() => {
  Object.defineProperty(window, "g_main", {
    configurable: true,
    value: { apolloClient: {} },
  });
});

const createBackupData = (hasEncryptionResource?: boolean): BackupData =>
  ({
    vmInstance: {
      hasEncryptionResource,
    },
  }) as BackupData;

describe("verifyRemoteBackupEncryption", () => {
  it("rejects backup data that belongs to an encrypted VM", () => {
    expect(verifyRemoteBackupEncryption(createBackupData(true))).toBe(false);
  });

  it("allows backup data that belongs to an unencrypted VM", () => {
    expect(verifyRemoteBackupEncryption(createBackupData(false))).toBe(true);
  });

  it("keeps legacy backup data without encryption metadata available", () => {
    expect(verifyRemoteBackupEncryption(createBackupData())).toBe(true);
  });
});

describe("verifyCreateBackupJob", () => {
  const createVm = (haveScsiLun: boolean): VmInstance =>
    ({
      haveScsiLun,
      primaryStorage: { defaultProtocol: "Ceph" },
      state: VmInstanceState.Running,
    }) as VmInstance;

  it("rejects creating a backup for a VM that has an RDM disk", () => {
    expect(verifyCreateBackupJob(createVm(true))).toBe(false);
  });

  it("allows creating a backup for a running VM without RDM disks", () => {
    expect(verifyCreateBackupJob(createVm(false))).toBe(true);
  });
});
