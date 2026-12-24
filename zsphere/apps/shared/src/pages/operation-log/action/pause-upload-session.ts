import {
  refreshResumableUploadSessions,
  updateUploadSession,
} from "@zstack/zsphere-hooks";

interface PausableUpload {
  pause: () => void;
}

export const pauseUploadSession = async (
  longJobUuid: string | undefined,
  file: PausableUpload | null | undefined,
) => {
  if (file) {
    file.pause();
  } else {
    await updateUploadSession(longJobUuid, {
      status: "PAUSED",
    }).catch(() => null);
  }
  void refreshResumableUploadSessions({ force: true });
};
