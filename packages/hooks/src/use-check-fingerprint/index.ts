import FingerprintJS from "@fingerprintjs/fingerprintjs";
import MD5 from "crypto-js/md5";
import dayjs from "dayjs";
import { useEffect, useState } from "react";

interface FingerprintHistory {
  push(path: string): void;
}

// 日志只保留故障类别与非敏感环境信息，不记录会话、完整 URL 或指纹摘要。
interface FingerprintLogData {
  origin: string;
  date_nanos: string;
  version: string;
  product: string;
  level: string;
  eventType: string;
  extraData: string;
}

const getFp = async () => {
  const fp = await FingerprintJS.load({ monitoring: false });
  const { components } = await fp.get();
  // 移除官方注释中写明有不稳定情况的组件与我们测试中出现不稳定情况的组件
  const customComponents = {
    fonts: components.fonts,
    domBlockers: components.domBlockers,
    audio: components.audio,
    screenFrame: components.screenFrame,
    canvas: components.canvas,
    osCpu: components.osCpu,
    languages: components.languages,
    colorDepth: components.colorDepth,
    deviceMemory: components.deviceMemory,
    screenResolution: components.screenResolution,
    hardwareConcurrency: components.hardwareConcurrency,
    timezone: components.timezone,
    cpuClass: components.cpuClass,
    sessionStorage: components.sessionStorage,
    localStorage: components.localStorage,
    indexedDB: components.indexedDB,
    openDatabase: components.openDatabase,
    platform: components.platform,
    vendor: components.vendor,
    vendorFlavors: components.vendorFlavors,
    cookiesEnabled: components.cookiesEnabled,
    colorGamut: components.colorGamut,
    invertedColors: components.invertedColors,
    forcedColors: components.forcedColors,
    hdr: components.hdr,
    architecture: components.architecture,
  };
  return FingerprintJS.hashComponents(customComponents);
};

// 更稳一点可以把这个方法放到后台去，防止前端代码被逆向出来哈希函数
const genHash = async (sessionId: string, fp: string) => {
  return MD5(`${sessionId}${fp}`).toString();
};

export const useCheckFingerprint = (
  history: FingerprintHistory,
  localKey: string,
  version: string,
  product: string,
) => {
  const [failure, setFailure] = useState<Error | null>(null);

  useEffect(() => {
    const check = async () => {
      const fp = await getFp();
      const oldHash = localStorage.getItem(localKey);
      if (oldHash) {
        const newHash = await genHash(localStorage.getItem("sessionId")!, fp);
        if (oldHash !== newHash) {
          const logData: FingerprintLogData = {
            origin: window.location.origin,
            date_nanos: dayjs(new Date()).toISOString(),
            version,
            product,
            level: "info",
            eventType: "check_fp",
            extraData: JSON.stringify({ reason: "fingerprint_mismatch" }),
          };
          try {
            const logger =
              "logManager" in window ? window.logManager : undefined;
            if (logger !== undefined) {
              if (
                logger === null ||
                typeof logger !== "object" ||
                !("log" in logger) ||
                typeof logger.log !== "function"
              ) {
                throw new TypeError("window.logManager.log must be a function");
              }
              logger.log(logData);
            }
          } finally {
            history.push("/login");
          }
        }
      } else {
        const hash = await genHash(localStorage.getItem("sessionId")!, fp);
        localStorage.setItem(localKey, hash);
      }
    };
    void check().catch((cause: unknown) => {
      setFailure(new Error("Browser fingerprint check failed", { cause }));
    });
  }, []);

  if (failure) {
    throw failure;
  }
};
