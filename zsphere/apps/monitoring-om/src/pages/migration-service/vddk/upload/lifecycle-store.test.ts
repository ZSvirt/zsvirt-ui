import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useVddkUploadLifecycle } from "./lifecycle-store";

describe("VDDK upload lifecycle store", () => {
  afterEach(() => {
    useVddkUploadLifecycle.getState().clearCurrent();
  });

  it("keeps the active attempt and action id across route unmount and remount", () => {
    const firstRoute = renderHook(() => useVddkUploadLifecycle());
    let attemptId = 0;

    act(() => {
      attemptId = firstRoute.result.current.beginAttempt();
      firstRoute.result.current.markInitializing(attemptId);
      firstRoute.result.current.markInitialized(attemptId, "action-vddk");
    });
    expect(firstRoute.result.current).toMatchObject({
      phase: "uploading",
      attemptId,
      actionId: "action-vddk",
    });

    firstRoute.unmount();

    const nextRoute = renderHook(() => useVddkUploadLifecycle());
    expect(nextRoute.result.current).toMatchObject({
      phase: "uploading",
      attemptId,
      actionId: "action-vddk",
    });
  });

  it("moves a matching VDDK action to verification and ignores other actions", () => {
    const lifecycle = useVddkUploadLifecycle.getState();
    const attemptId = lifecycle.beginAttempt();
    lifecycle.markInitialized(attemptId, "action-vddk");

    expect(lifecycle.markActionFinished("action-other")).toBe(false);
    expect(useVddkUploadLifecycle.getState().phase).toBe("uploading");

    expect(lifecycle.markActionFinished("action-vddk")).toBe(true);
    expect(useVddkUploadLifecycle.getState().phase).toBe("verifying");
  });

  it("does not let a stale attempt finish or clear a newer attempt", () => {
    const lifecycle = useVddkUploadLifecycle.getState();
    const staleAttemptId = lifecycle.beginAttempt();
    lifecycle.markInitialized(staleAttemptId, "action-stale");
    const currentAttemptId = lifecycle.beginAttempt();
    lifecycle.markInitialized(currentAttemptId, "action-current");

    expect(
      lifecycle.markAttemptActionFinished(staleAttemptId, "action-stale"),
    ).toBe(false);
    lifecycle.clearAttempt(staleAttemptId);

    expect(useVddkUploadLifecycle.getState()).toMatchObject({
      phase: "uploading",
      attemptId: currentAttemptId,
      actionId: "action-current",
    });
  });
});
