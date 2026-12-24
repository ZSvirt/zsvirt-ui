import type * as ApolloClient from "@apollo/client";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";

import { L3NetworkIpInput } from "./l3-network-ip-input";

interface FreeIpResult {
  data: {
    getFreeIpOfL3Network: {
      ipv4List: string[];
      ipv6List: string[];
    };
  };
}

interface QueryCall {
  variables: {
    ipVersion: 4 | 6;
    l3NetworkUuid: string;
  };
}

const apolloMocks = vi.hoisted(() => ({
  queryFreeIps: vi.fn(),
}));

vi.mock("@apollo/client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApolloClient>();

  return {
    ...actual,
    useLazyQuery: vi.fn(() => [apolloMocks.queryFreeIps]),
  };
});

function getResult(
  ipv4List: string[] = [],
  ipv6List: string[] = [],
): FreeIpResult {
  return {
    data: {
      getFreeIpOfL3Network: {
        ipv4List,
        ipv6List,
      },
    },
  };
}

function ControlledInput({
  ipVersion = 4,
  l3NetworkUuid,
  onChange,
}: {
  ipVersion?: 4 | 6;
  l3NetworkUuid?: string;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = useState("");

  return (
    <L3NetworkIpInput
      ipVersion={ipVersion}
      l3NetworkUuid={l3NetworkUuid}
      placeholder="IPv4 address"
      value={value}
      onChange={(nextValue) => {
        setValue(nextValue);
        onChange?.(nextValue);
      }}
    />
  );
}

describe("L3NetworkIpInput", () => {
  beforeEach(() => {
    apolloMocks.queryFreeIps.mockReset();
    apolloMocks.queryFreeIps.mockResolvedValue(getResult());
  });

  afterEach(() => {
    cleanup();
  });

  it("does not query when l3NetworkUuid is missing", () => {
    render(<L3NetworkIpInput placeholder="IPv4 address" />);

    expect(apolloMocks.queryFreeIps).not.toHaveBeenCalled();
  });

  it("queries free IPs with the selected network uuid and IP version", async () => {
    render(<L3NetworkIpInput l3NetworkUuid="l3-1" ipVersion={6} />);

    await waitFor(() => {
      expect(apolloMocks.queryFreeIps).toHaveBeenCalledWith({
        variables: {
          ipVersion: 6,
          l3NetworkUuid: "l3-1",
        },
      });
    });
  });

  it("renders IPv4 and IPv6 free IPs as focus-triggered options", async () => {
    apolloMocks.queryFreeIps
      .mockResolvedValueOnce(getResult(["192.168.0.10"], ["fd00::10"]))
      .mockResolvedValueOnce(getResult(["192.168.0.10"], ["fd00::10"]));
    const { rerender } = render(
      <L3NetworkIpInput
        l3NetworkUuid="l3-1"
        ipVersion={4}
        placeholder="IP"
        value="manual"
      />,
    );

    fireEvent.focus(screen.getByPlaceholderText("IP"));
    await waitFor(() => {
      expect(screen.getByText("192.168.0.10")).toBeTruthy();
    });

    rerender(
      <L3NetworkIpInput
        l3NetworkUuid="l3-1"
        ipVersion={6}
        placeholder="IP"
        value="manual"
      />,
    );
    fireEvent.focus(screen.getByPlaceholderText("IP"));

    await waitFor(() => {
      expect(screen.getByText("fd00::10")).toBeTruthy();
    });
    expect(screen.queryByText("192.168.0.10")).toBeNull();
  });

  it("auto fills the first free IP when the current value is empty", async () => {
    const onChange = vi.fn();
    apolloMocks.queryFreeIps.mockResolvedValue(getResult(["192.168.0.10"]));

    render(<ControlledInput l3NetworkUuid="l3-1" onChange={onChange} />);

    await waitFor(() => {
      expect(
        (screen.getByPlaceholderText("IPv4 address") as HTMLInputElement).value,
      ).toBe("192.168.0.10");
    });
    expect(onChange).toHaveBeenCalledWith("192.168.0.10");
  });

  it("auto fills once per network and allows auto fill again after switching networks", async () => {
    const onChange = vi.fn();
    apolloMocks.queryFreeIps.mockImplementation((call: QueryCall) => {
      const ip =
        call.variables.l3NetworkUuid === "l3-1"
          ? "192.168.0.10"
          : "192.168.1.10";
      return Promise.resolve(getResult([ip]));
    });
    const { rerender } = render(
      <L3NetworkIpInput l3NetworkUuid="l3-1" value="" onChange={onChange} />,
    );

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith("192.168.0.10");
    });
    expect(onChange).toHaveBeenCalledTimes(1);

    rerender(
      <L3NetworkIpInput l3NetworkUuid="l3-1" value="" onChange={onChange} />,
    );

    expect(onChange).toHaveBeenCalledTimes(1);

    rerender(
      <L3NetworkIpInput l3NetworkUuid="l3-2" value="" onChange={onChange} />,
    );

    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith("192.168.1.10");
    });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("passes manual input through even when it is not in the option list", async () => {
    const onChange = vi.fn();
    apolloMocks.queryFreeIps.mockResolvedValue(getResult(["192.168.0.10"]));

    render(
      <L3NetworkIpInput
        l3NetworkUuid="l3-1"
        placeholder="IPv4 address"
        value=""
        onChange={onChange}
      />,
    );

    const input = screen.getByPlaceholderText("IPv4 address");
    fireEvent.change(input, { target: { value: "192.168.0.99" } });

    expect(onChange).toHaveBeenCalledWith("192.168.0.99");
  });

  it("ignores stale responses after the network changes", async () => {
    const onChange = vi.fn();
    let resolveFirst: (result: FreeIpResult) => void = () => {};
    let resolveSecond: (result: FreeIpResult) => void = () => {};
    apolloMocks.queryFreeIps.mockImplementation((call: QueryCall) => {
      if (call.variables.l3NetworkUuid === "l3-1") {
        return new Promise<FreeIpResult>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return new Promise<FreeIpResult>((resolve) => {
        resolveSecond = resolve;
      });
    });
    const { rerender } = render(
      <ControlledInput l3NetworkUuid="l3-1" onChange={onChange} />,
    );

    rerender(<ControlledInput l3NetworkUuid="l3-2" onChange={onChange} />);

    await act(async () => {
      resolveSecond(getResult(["192.168.1.10"]));
    });

    await waitFor(() => {
      expect(
        (screen.getByPlaceholderText("IPv4 address") as HTMLInputElement).value,
      ).toBe("192.168.1.10");
    });

    await act(async () => {
      resolveFirst(getResult(["192.168.0.10"]));
    });

    fireEvent.focus(screen.getByPlaceholderText("IPv4 address"));

    expect(screen.queryByText("192.168.0.10")).toBeNull();
    expect(onChange).not.toHaveBeenCalledWith("192.168.0.10");
  });
});
