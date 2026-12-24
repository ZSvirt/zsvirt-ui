import { VmInstanceState } from "@zstack/zsphere-types";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@zstack/zsphere-utils", () => ({
  isVhostStorage: () => false,
  isZbsStorage: () => false,
}));

type CreateBackupVm = {
  haveScsiLun?: boolean | null;
  primaryStorage?: {
    defaultProtocol?: string | null;
  } | null;
  state?: VmInstanceState | null;
};

type VerifyCreateBackupJob = (current: CreateBackupVm) => boolean;
type VerifyBackup = (
  current: CreateBackupVm,
  source?: unknown,
) => Promise<boolean>;

let verifyCreateBackupJob: VerifyCreateBackupJob;
let verifyBackup: VerifyBackup;

const apolloQuery = vi.fn();

const createVm = (overrides: Partial<CreateBackupVm> = {}): CreateBackupVm => ({
  haveScsiLun: false,
  primaryStorage: {
    defaultProtocol: "Ceph",
  },
  state: VmInstanceState.Running,
  ...overrides,
});

describe("vm action validators", () => {
  beforeAll(async () => {
    vi.stubGlobal(
      "window",
      Object.assign(window, {
        g_main: {
          apolloClient: {
            query: apolloQuery,
          },
        },
      }),
    );

    const validators = await import("../validators");
    verifyCreateBackupJob =
      validators.verifyCreateBackupJob as VerifyCreateBackupJob;
    verifyBackup = validators.verifyBackup as VerifyBackup;
  });

  beforeEach(() => {
    apolloQuery.mockReset();
  });

  it("rejects creating a backup for a VM that has an RDM disk in resource actions", () => {
    expect(verifyCreateBackupJob(createVm({ haveScsiLun: true }))).toBe(false);
  });

  it("allows creating a backup for a running VM without RDM disks", () => {
    expect(verifyCreateBackupJob(createVm())).toBe(true);
  });

  it("allows community VM backup without querying commercial licenses", async () => {
    await expect(verifyBackup(createVm())).resolves.toBe(true);
    expect(apolloQuery).not.toHaveBeenCalled();
  });
});
