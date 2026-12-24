import { gql } from "@apollo/client";
import dayjs from "dayjs";
import duration from "dayjs/plugin/duration";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

import { getGmainApolloClient } from "../shared/gmain-apollo";

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(duration);

const getCurrentTime = gql`
  query getCurrentTime {
    getCurrentTime {
      currentTime {
        MillionSeconds
        Seconds
      }
      timezone
      offset
    }
  }
`;
interface CurrentTimeData {
  getCurrentTime?: {
    currentTime?: { MillionSeconds?: number; Seconds?: number } | null;
    timezone?: string;
    offset?: number;
  };
}
export class TimeService {
  private timeWorker: Worker;

  private millionSeconds: number = 0;

  private timeChangeListeners: ((time: number) => void)[] = [];

  private timezone: string = "";

  constructor(timeWorker: Worker) {
    this.timeWorker = timeWorker;
    this.timeWorker.onmessage = (e) => {
      this.millionSeconds = e.data;
      this.notifyTimeChangeListeners();
    };
  }

  getCurrentTime() {
    return this.millionSeconds;
  }

  getTimezone() {
    return this.timezone;
  }

  // 添加时间变化监听器
  addTimeChangeListener(listener: (time: number) => void) {
    this.timeChangeListeners.push(listener);
  }

  startTimer() {
    const client = getGmainApolloClient();
    if (client) {
      client
        .query<CurrentTimeData>({
          query: getCurrentTime,
          fetchPolicy: "no-cache",
        })
        .then(({ data }) => {
          let _timezone = data?.getCurrentTime?.timezone ?? "";
          if (_timezone === "Asia/Beijing") {
            _timezone = "Asia/Shanghai";
          }
          this.timezone = _timezone;
          // 发到worker执行会有两秒的延迟，这边手动续2秒。
          // Number() 保持原 any 链路下取不到值时 undefined→NaN 的运行时行为,勿改成 ?? 0
          this.millionSeconds =
            Number(data?.getCurrentTime?.currentTime?.MillionSeconds) + 2000;
          this.timeWorker.postMessage({
            op: "start",
            time: this.millionSeconds,
          });
        });
    } else {
      let _timezone = dayjs.tz.guess();
      if (_timezone === "Asia/Beijing") {
        _timezone = "Asia/Shanghai";
      }
      this.timezone = _timezone;
      this.millionSeconds = new Date("2024-04-17").getTime() + 2000;
      this.timeWorker.postMessage({
        op: "start",
        time: this.millionSeconds,
      });
    }
  }

  stopTimer() {
    this.timeWorker.postMessage({ op: "stop" });
  }

  resetTimer() {
    this.stopTimer();
    this.startTimer();
  }

  // 通知所有监听器时间变化
  private notifyTimeChangeListeners() {
    for (const listener of this.timeChangeListeners) {
      listener(this.millionSeconds);
    }
  }
}
