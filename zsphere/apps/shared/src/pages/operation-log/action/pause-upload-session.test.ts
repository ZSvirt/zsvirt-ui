import {
  refreshResumableUploadSessions,
  updateUploadSession,
} from "@zstack/zsphere-hooks";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { pauseUploadSession } from "./pause-upload-session";

vi.mock("@zstack/zsphere-hooks", () => ({
  refreshResumableUploadSessions: vi.fn(async () => []),
  updateUploadSession: vi.fn(async () => ({ status: "PAUSED" })),
}));

describe("pauseUploadSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("pauses the local uploader and lets its manual-pause lifecycle persist the session", async () => {
    const file = { pause: vi.fn() };

    await pauseUploadSession("job-1", file);

    expect(file.pause).toHaveBeenCalledTimes(1);
    expect(updateUploadSession).not.toHaveBeenCalled();
    expect(refreshResumableUploadSessions).toHaveBeenCalledTimes(1);
  });

  it("persists PAUSED when there is no local uploader", async () => {
    await pauseUploadSession("job-1", null);

    expect(updateUploadSession).toHaveBeenCalledWith("job-1", {
      status: "PAUSED",
    });
    expect(refreshResumableUploadSessions).toHaveBeenCalledTimes(1);
  });
});
