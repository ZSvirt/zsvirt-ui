import { create } from "zustand";

import type { VddkTerminalUploadStatus } from "../../types";

export type VddkUploadPhase =
  | "idle"
  | "preparing"
  | "initializing"
  | "uploading"
  | "verifying"
  | "failed";

interface VddkUploadLifecycleState {
  phase: VddkUploadPhase;
  revision: number;
  attemptId: number;
  settledTransfer?: { attemptId: number; status: VddkTerminalUploadStatus };
  actionId?: string;
  beginAttempt: () => number;
  markInitializing: (attemptId: number) => void;
  markInitialized: (attemptId: number, actionId?: string) => void;
  markActionFinished: (actionId?: string) => boolean;
  markAttemptActionFinished: (attemptId: number, actionId?: string) => boolean;
  markTransferFailed: (attemptId: number) => boolean;
  clearAttempt: (attemptId: number, status?: VddkTerminalUploadStatus) => void;
  clearCurrent: () => void;
}

let nextAttemptId = 0;

const idleState = () => ({
  phase: "idle" as const,
  attemptId: 0,
  actionId: undefined,
  settledTransfer: undefined,
});

export const useVddkUploadLifecycle = create<VddkUploadLifecycleState>(
  (set, get) => ({
    ...idleState(),
    revision: 0,
    beginAttempt: () => {
      const attemptId = ++nextAttemptId;
      set({
        phase: "preparing",
        attemptId,
        actionId: undefined,
        settledTransfer: undefined,
        revision: get().revision + 1,
      });
      return attemptId;
    },
    markInitializing: (attemptId) => {
      if (get().attemptId !== attemptId || get().phase === "idle") {
        return;
      }
      set({ phase: "initializing", revision: get().revision + 1 });
    },
    markInitialized: (attemptId, actionId) => {
      if (get().attemptId !== attemptId || get().phase === "idle") {
        return;
      }
      set({ phase: "uploading", actionId, revision: get().revision + 1 });
    },
    markActionFinished: (actionId) => {
      const current = get();
      if (
        current.phase === "idle" ||
        !current.actionId ||
        current.actionId !== actionId
      ) {
        return false;
      }
      set({
        phase: current.phase === "failed" ? "failed" : "verifying",
        revision: current.revision + 1,
      });
      return true;
    },
    markAttemptActionFinished: (attemptId, actionId) => {
      const current = get();
      if (
        current.phase === "idle" ||
        current.attemptId !== attemptId ||
        !current.actionId ||
        current.actionId !== actionId
      ) {
        return false;
      }
      set({
        phase: current.phase === "failed" ? "failed" : "verifying",
        revision: current.revision + 1,
      });
      return true;
    },
    markTransferFailed: (attemptId) => {
      const current = get();
      if (current.settledTransfer?.attemptId === attemptId) {
        // Consume the late error once. The server result still owns the displayed status.
        set({ settledTransfer: undefined });
        return current.settledTransfer.status === "NOT_UPLOADED";
      }
      if (
        current.attemptId !== attemptId ||
        (current.phase !== "uploading" && current.phase !== "verifying")
      ) {
        return false;
      }
      set({ phase: "failed", revision: current.revision + 1 });
      return true;
    },
    clearAttempt: (attemptId, status) => {
      const current = get();
      if (current.attemptId === attemptId) {
        set({
          ...idleState(),
          settledTransfer:
            status &&
            (current.phase === "uploading" || current.phase === "verifying")
              ? { attemptId, status }
              : undefined,
          revision: current.revision + 1,
        });
      }
    },
    clearCurrent: () => set({ ...idleState(), revision: get().revision + 1 }),
  }),
);
