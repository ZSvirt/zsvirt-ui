import { createMockIntl } from "@zstack/form/testing";
import { PrimaryStorageStatus } from "@zstack/zsphere-types";
import type { PrimaryStorageVO } from "@zstack/zsphere-types/graphql";
import type { IntlShape } from "react-intl";
import { beforeAll, describe, expect, it, vi } from "vitest";

type VerifyConsistencyCheckStatus = (
  current: PrimaryStorageVO,
) => Promise<boolean>;

let verifyConsistencyCheckStatus: VerifyConsistencyCheckStatus;
let validateRegisterVmRunLocation: (
  selected:
    | {
        type?: string;
        attr?: { hasConnectedHost?: boolean };
      }
    | undefined,
  intl: IntlShape,
) => Promise<void>;

const intl = createMockIntl();

const createPrimaryStorage = (status: PrimaryStorageStatus): PrimaryStorageVO =>
  ({
    status,
  }) as PrimaryStorageVO;

describe("primary storage action validators", () => {
  beforeAll(async () => {
    vi.stubGlobal("window", {
      g_main: {
        apolloClient: {
          query: vi.fn(),
        },
      },
    });

    const validators = await import("../validator");
    verifyConsistencyCheckStatus = (
      validators as typeof validators & {
        verifyConsistencyCheckStatus?: VerifyConsistencyCheckStatus;
      }
    ).verifyConsistencyCheckStatus as VerifyConsistencyCheckStatus;
    validateRegisterVmRunLocation = validators.validateRegisterVmRunLocation;
  });

  it("requires a run location when registering a VM", async () => {
    await expect(validateRegisterVmRunLocation(undefined, intl)).rejects.toBe(
      "Select a location.",
    );
  });

  it("rejects a cluster without an accessible connected host", async () => {
    await expect(
      validateRegisterVmRunLocation(
        { type: "cluster", attr: { hasConnectedHost: false } },
        intl,
      ),
    ).rejects.toBe(
      "No host has access to the data storage where the configuration file is located.",
    );
  });

  it("accepts a host or a cluster with an accessible connected host", async () => {
    await expect(
      validateRegisterVmRunLocation({ type: "host" }, intl),
    ).resolves.toBeUndefined();
    await expect(
      validateRegisterVmRunLocation(
        { type: "cluster", attr: { hasConnectedHost: true } },
        intl,
      ),
    ).resolves.toBeUndefined();
  });

  it("disables consistency checks while the primary storage is connected", async () => {
    expect(verifyConsistencyCheckStatus).toBeTypeOf("function");
    await expect(
      verifyConsistencyCheckStatus(
        createPrimaryStorage(PrimaryStorageStatus.Connected),
      ),
    ).resolves.toBe(false);
  });

  it("allows consistency checks while the primary storage is disconnected", async () => {
    expect(verifyConsistencyCheckStatus).toBeTypeOf("function");
    await expect(
      verifyConsistencyCheckStatus(
        createPrimaryStorage(PrimaryStorageStatus.Disconnected),
      ),
    ).resolves.toBe(true);
  });
});
