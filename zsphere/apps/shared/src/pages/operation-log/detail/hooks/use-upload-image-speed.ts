import { OperationLongjobStatus } from "@zstack/zsphere-types";
import type { OperationLog } from "@zstack/zsphere-types/graphql";
import { useEffect, useState } from "react";

import { getAllLongjobs } from "../../action/validators";
import { useZsvResume } from "../../use-zsv-resume";

interface UploadMonitor {
  jobId?: string;
  getRealUuid?: () => string | undefined;
  monitor?: (
    callBack: (speed: number, complete: boolean) => void,
  ) => (() => void) | void;
}

const getUploadJobId = (upload?: UploadMonitor) =>
  upload?.getRealUuid?.() ?? upload?.jobId;

const canMonitorUploadSpeed = (longJobState?: OperationLongjobStatus) =>
  !longJobState || longJobState === OperationLongjobStatus.RUNNING;

export const useUploadImageSpeed = (
  operationLog?: OperationLog,
  longJobState?: OperationLongjobStatus,
) => {
  const [speed, setSpeed] = useState<string>("");
  const [complete, setComplete] = useState<boolean>(false);
  const [current, setCurrent] = useState<UploadMonitor>();
  const resume = useZsvResume();
  const currentLongjob = operationLog
    ? getAllLongjobs(operationLog)?.[0]
    : undefined;
  const effectiveLongJobState = longJobState ?? currentLongjob?.state;

  useEffect(() => {
    if (!current) {
      setComplete(false);
      setSpeed("");
      return;
    }

    const stopMonitor = current.monitor?.((s, _complete) => {
      setComplete(_complete);
      setSpeed(`${Number((s / (1024 * 1024)).toFixed(2))} MB/s`);
    });

    return () => {
      stopMonitor?.();
    };
  }, [current]);

  useEffect(() => {
    if (
      !operationLog ||
      !currentLongjob?.longJobUuid ||
      !canMonitorUploadSpeed(effectiveLongJobState)
    ) {
      setCurrent(undefined);
      return;
    }

    const file = resume(operationLog)?.getFile() as UploadMonitor | undefined;
    setCurrent(
      getUploadJobId(file) === currentLongjob.longJobUuid ? file : undefined,
    );
  }, [
    operationLog,
    resume,
    effectiveLongJobState,
    currentLongjob?.longJobUuid,
  ]);
  return { speed, complete };
};
