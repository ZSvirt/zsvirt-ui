import { createIntl, createIntlCache } from "react-intl";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

let validate: typeof import("../validator").validateRegisterVmRunLocation;
const intl = createIntl({ locale: "en-US", messages: {} }, createIntlCache());

describe("VM registration run location", () => {
  beforeAll(async () => {
    vi.stubGlobal("window", { g_main: { apolloClient: { query: vi.fn() } } });
    validate = (await import("../validator")).validateRegisterVmRunLocation;
  });

  afterAll(() => vi.unstubAllGlobals());

  it("rejects a missing location", async () => {
    await expect(validate(undefined, intl)).rejects.toBe("Select a location.");
  });

  it("rejects clusters without an accessible host", async () => {
    await expect(
      validate({ type: "cluster", attr: { hasConnectedHost: false } }, intl),
    ).rejects.toBe(
      "No host has access to the data storage where the configuration file is located.",
    );
  });

  it("accepts a host and a cluster with an accessible host", async () => {
    await expect(validate({ type: "host" }, intl)).resolves.toBeUndefined();
    await expect(
      validate({ type: "cluster", attr: { hasConnectedHost: true } }, intl),
    ).resolves.toBeUndefined();
  });
});
