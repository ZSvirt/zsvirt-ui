import { describe, expect, it, vi } from "vitest";

import { buildCloneVmPayload, CloneTypeEnum } from "../utils";

vi.mock(
  "../../../create-vm-by-resource/vm-template/advance-card/hardware/tpm",
  () => ({
    TpmConfigMethodEnum: {
      Reset: "Reset",
      Retain: "Retain",
    },
  }),
);

vi.mock("../../../create/encryption-ui", () => ({
  getDiskEncryptionField: (index: number) => `diskEncryption-${index}`,
  isVmEncryptionEnabled: (source?: { vmEncryption?: boolean }) =>
    source?.vmEncryption === true,
  VM_ENCRYPTION_FIELD: "vmEncryption",
}));

describe("buildCloneVmPayload", () => {
  it("moves storage and system tags into diskAOs", () => {
    const payload = buildCloneVmPayload({
      values: {
        name: "cloned-vm",
        count: 1,
        strategy: false,
        hostname: "",
        vmGroupList: [],
        "storePath-0": [{ uuid: "root-primary-storage" }],
        "storePath-1": [{ uuid: "data-primary-storage" }],
        "volumeStoragePool-0": [{ poolName: "root-pool" }],
        "volumeStoragePool-1": [{ poolName: "data-pool" }],
        "allocationType-0": "ThinProvisioning",
        "allocationType-1": "ThickProvisioning",
        "diskUuid-0": "root-volume",
        "diskEncryption-0": true,
        "diskUuid-1": "data-volume",
        "diskEncryption-1": false,
      },
      sourceVm: {
        uuid: "source-vm-uuid",
        platform: "Linux",
        cpuNum: 4,
      } as never,
      cloneType: CloneTypeEnum.FullClone,
    });

    expect(payload.diskAOs).toEqual([
      {
        sourceUuid: "root-volume",
        primaryStorageUuid: "root-primary-storage",
        encrypted: true,
        systemTags: [
          "volumeProvisioningStrategy::ThinProvisioning",
          "ceph::rootPoolName::root-pool",
        ],
      },
      {
        sourceUuid: "data-volume",
        primaryStorageUuid: "data-primary-storage",
        encrypted: false,
        systemTags: [
          "volumeProvisioningStrategy::ThickProvisioning",
          "ceph::pool::data-pool",
        ],
      },
    ]);
    expect(payload).not.toHaveProperty("primaryStorageUuidForRootVolume");
    expect(payload).not.toHaveProperty("primaryStorageUuidForDataVolume");
    expect(payload).not.toHaveProperty("rootVolumeSystemTags");
    expect(payload).not.toHaveProperty("dataVolumeSystemTags");
  });

  it("sends an empty network list when every NIC is removed", () => {
    const payload = buildCloneVmPayload({
      values: {
        name: "cloned-vm",
        count: 1,
        strategy: false,
        hostname: "",
        vmGroupList: [],
      },
      sourceVm: {
        uuid: "source-vm-uuid",
        platform: "Linux",
        cpuNum: 4,
      } as never,
      cloneType: CloneTypeEnum.FullClone,
    });

    expect(payload.l3NetworkUuids).toEqual([]);
    expect(payload).not.toHaveProperty("defaultL3NetworkUuid");
  });

  it("adds encrypted to each diskAO like template-based creation", () => {
    const payload = buildCloneVmPayload({
      values: {
        name: "cloned-vm",
        count: 1,
        strategy: false,
        hostname: "",
        vmGroupList: [],
        vmEncryption: true,
        "diskUuid-0": "root-volume",
        "diskEncryption-0": true,
        "diskUuid-1": "data-volume",
        "diskEncryption-1": false,
        "diskUuid-2": "rdm-lun",
      },
      sourceVm: {
        uuid: "source-vm-uuid",
        platform: "Linux",
        cpuNum: 4,
      } as never,
      cloneType: CloneTypeEnum.FullClone,
    });

    expect(payload.vmEncryption).toBe(true);
    expect(payload.diskAOs).toEqual([
      { sourceUuid: "root-volume", encrypted: true },
      { sourceUuid: "data-volume", encrypted: false },
      { sourceUuid: "rdm-lun" },
    ]);
    expect(payload).not.toHaveProperty("encrypted");
    expect(payload).not.toHaveProperty("diskEncryption-0");
  });

  it("sends per-disk encryption settings for fast full clone", () => {
    const payload = buildCloneVmPayload({
      values: {
        name: "cloned-vm",
        count: 1,
        strategy: false,
        hostname: "",
        vmGroupList: [],
        vmEncryption: true,
        "diskUuid-0": "root-volume",
        "diskEncryption-0": true,
        "diskUuid-1": "data-volume",
        "diskEncryption-1": false,
      },
      sourceVm: {
        uuid: "source-vm-uuid",
        platform: "Linux",
        cpuNum: 4,
      } as never,
      cloneType: CloneTypeEnum.FastFullClone,
    });

    expect(payload.vmEncryption).toBe(true);
    expect(payload.diskAOs).toEqual([
      { sourceUuid: "root-volume", encrypted: true },
      { sourceUuid: "data-volume", encrypted: false },
    ]);
  });

  it("preserves the NIC driver, device and security group on clone", () => {
    const payload = buildCloneVmPayload({
      values: {
        name: "clone",
        count: 1,
        strategy: false,
        hostname: "",
        vmGroupList: [],
        "l3NetworkUuids-0": [{ uuid: "network-1" }],
        "nicType-0": "SR-IOV",
        "nicDevice-0": [{ uuid: "vf-1" }],
        "securityGroup-0": [{ uuid: "sg-1" }],
      },
      sourceVm: {
        uuid: "source-vm-uuid",
        platform: "Linux",
        cpuNum: 4,
      } as never,
      cloneType: CloneTypeEnum.FullClone,
    });

    expect(payload.vmNicConfig).toEqual([
      expect.objectContaining({
        l3NetworkUuid: "network-1",
        driverType: "SR-IOV",
        vfParentUuid: "vf-1",
        securityGroupList: ["sg-1"],
      }),
    ]);
    expect(payload.vmNicParams).toContain("SR-IOV");
    expect(payload.vmNicParams).toContain("vf-1");
  });
});
