import { zodResolver } from "@hookform/resolvers/zod";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useDialogHookFormAdapter } from "@zstack/form";
import { createMockIntl } from "@zstack/form/testing";
import type * as ZSphereUtils from "@zstack/zsphere-utils";
import { useForm } from "react-hook-form";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createHostKernelInterfaceConfigSchema,
  type HostKernelInterfaceConfigValues,
} from "../schema";

vi.mock("@zstack/zsphere-utils", async () => {
  const actual = await vi.importActual<typeof ZSphereUtils>(
    "@zstack/zsphere-utils",
  );
  return {
    isIP: actual.isIP,
    isValidNetMask: actual.isValidNetMask,
    ipToInt: actual.ipToInt,
  };
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const intl = createMockIntl();
const values: HostKernelInterfaceConfigValues = {
  name: "kernel-interface",
  description: "",
  trafficTypes: [],
  requiredIp: "192.0.2.20",
  netmask: "255.255.255.0",
};

describe("host kernel IP availability failure", () => {
  it("reports a field error through the actual resolver and dialog adapter, then clears it on retry", async () => {
    const check = vi
      .fn()
      .mockRejectedValueOnce(new Error("availability request failed"))
      .mockResolvedValue(true);
    const schema = createHostKernelInterfaceConfigSchema(intl, {
      currentIp: "192.0.2.1",
      validateIpAvailability: check,
    });
    const { result } = renderHook(() => {
      const form = useForm({
        defaultValues: values,
        resolver: zodResolver(schema),
      });
      return {
        form,
        adapter: useDialogHookFormAdapter(form, values),
        errors: form.formState.errors,
      };
    });

    await act(async () => {
      await expect(
        result.current.adapter.validateFields(),
      ).rejects.toMatchObject({
        errorFields: [{ name: ["requiredIp"], errors: ["验证失败"] }],
      });
    });
    expect(result.current.errors.requiredIp?.message).toBe("验证失败");
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      "[HostKernelInterface] IP availability request failed",
      { errorType: "Error" },
    );

    await act(async () => {
      await expect(result.current.adapter.validateFields()).resolves.toEqual(
        values,
      );
    });
    expect(result.current.errors).toEqual({});
    expect(check).toHaveBeenCalledTimes(2);
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("retains the request cause in the validation issue without exposing it as the user message", async () => {
    const cause = new Error("availability request failed");
    const schema = createHostKernelInterfaceConfigSchema(intl, {
      validateIpAvailability: vi.fn().mockRejectedValue(cause),
    });
    const result = await schema.safeParseAsync(values);
    expect(result.success).toBe(false);
    expect(result.error?.issues).toContainEqual(
      expect.objectContaining({
        path: ["requiredIp"],
        message: "验证失败",
        params: { cause },
      }),
    );
  });

  it.each([{ isDefault: true }, { currentIp: values.requiredIp }])(
    "does not request availability for unchanged or default interfaces: %j",
    async (options) => {
      const check = vi.fn().mockRejectedValue(new Error("must not be called"));
      const schema = createHostKernelInterfaceConfigSchema(intl, {
        ...options,
        validateIpAvailability: check,
      });
      await expect(schema.parseAsync(values)).resolves.toEqual(values);
      expect(check).not.toHaveBeenCalled();
    },
  );
});
