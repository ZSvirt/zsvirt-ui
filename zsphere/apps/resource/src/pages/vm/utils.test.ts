import { describe, expect, it, vi } from "vitest";

import { vmConsoleModeMap } from "./utils";

// Console formatting does not use IP validation or the CPU selector's UI imports.
vi.mock("@zstack/zsphere-utils", () => ({
  isIP: vi.fn(),
  isIPV6IP: vi.fn(),
}));
vi.mock("./components/pcpu-select", () => ({
  cpuStrToArr: vi.fn(),
  getSelectValueFromCheckedKeys: vi.fn(),
}));

interface ConsoleModeCase {
  name: string;
  mode: string | null | undefined;
  addresses: string[] | null | undefined;
  expected: string | null | undefined;
}

const cases: ConsoleModeCase[] = [
  {
    name: "keeps the mode unavailable when the console query returns null",
    mode: null,
    addresses: null,
    expected: null,
  },
  {
    name: "handles a missing system tag when the console query returns null",
    mode: undefined,
    addresses: null,
    expected: undefined,
  },
  {
    name: "keeps the mode unavailable when no console addresses exist",
    mode: null,
    addresses: [],
    expected: null,
  },
  {
    name: "handles console addresses omitted from partial VM data",
    mode: undefined,
    addresses: undefined,
    expected: undefined,
  },
  {
    name: "uses an explicit mode even when console addresses are null",
    mode: "spice",
    addresses: null,
    expected: "spice",
  },
  {
    name: "formats an explicit dual mode when console addresses are null",
    mode: "vncAndSpice",
    addresses: null,
    expected: "vnc + spice",
  },
  {
    name: "prefers the configured mode over the address protocol",
    mode: "spice",
    addresses: ["vnc://127.0.0.1:5900"],
    expected: "spice",
  },
  {
    name: "derives the protocol from a single console address",
    mode: null,
    addresses: ["vnc://127.0.0.1:5900"],
    expected: "vnc",
  },
  {
    name: "derives dual mode from both console addresses",
    mode: undefined,
    addresses: ["vnc://127.0.0.1:5900", "spice://127.0.0.1:5901"],
    expected: "vnc + spice",
  },
];

describe("vmConsoleModeMap", () => {
  it.each(cases)("$name", ({ mode, addresses, expected }) => {
    expect(vmConsoleModeMap(mode, addresses)).toBe(expected);
  });
});
