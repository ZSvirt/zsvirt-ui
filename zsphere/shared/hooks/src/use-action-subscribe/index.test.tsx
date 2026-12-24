import { act, renderHook } from "@testing-library/react";
import type { ActionTaskResult } from "@zstack/zsphere-types/graphql";
import { Subject } from "rxjs";
import { describe, expect, it, vi } from "vitest";

import useActionSubscribe from ".";

describe("useActionSubscribe", () => {
  it("keeps the resource type callback and also exposes the correlated result", () => {
    const subject = new Subject<{
      data: ActionTaskResult;
      type: "progress" | "finish";
      isCurrentWindow?: boolean;
    }>();
    window.g_action_subscribe = subject;
    const onFinish = vi.fn();
    renderHook(() =>
      useActionSubscribe({
        resourceTypeList: ["MigrationService"],
        onFinish,
      }),
    );
    const result = {
      actionId: "action-vddk",
      sessionId: "session-1",
      state: "success",
      type: "MigrationService",
    } as unknown as ActionTaskResult;

    act(() => {
      (
        subject as unknown as {
          next: (value: { data: ActionTaskResult; type: "finish" }) => void;
        }
      ).next({ data: result, type: "finish" });
    });

    expect(onFinish).toHaveBeenCalledWith("MigrationService", true, result);
  });
});
