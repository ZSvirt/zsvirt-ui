import { useEffect } from "react";

import { TimeService } from "./time-service.ts";

// window.timeService 的全局声明由宿主侧持有
// (packages/products/zsv/shared/components/src/external.d.ts),本包不重复声明
type WindowWithTimeService = { timeService?: TimeService };

export const useSetTimeService = (workerUrl: string) => {
  useEffect(() => {
    // /vendor/time-worker.js
    if (typeof window !== "undefined") {
      const win = window as WindowWithTimeService;
      const timeWorker = new Worker(workerUrl);
      const timeService = new TimeService(timeWorker);
      timeService.startTimer();
      win.timeService = timeService;
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          win.timeService?.resetTimer();
        }
      });
    }
  }, []);
};
