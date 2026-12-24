import { useCallback, useEffect, useRef, useState } from "react";

export type ZmigrateExceptionType =
  | false
  | "SERVICE_UNAVAILABLE"
  | "MOUNT_FAILED"
  | "AUTH_FAILED";

const ZMIGRATE_ENTRY = "/zmigrate-ui/";
const HEALTH_CHECK_TIMEOUT = 15000;
const MAX_HEALTH_RETRIES = 3;
const HEALTH_RETRY_DELAY = 2000;

/**
 * Zmigrate 微应用状态管理 Hook
 *
 * zmigrate 是自有产品，直接使用 ZSV 的 session/token
 *
 * 功能：
 * 1. 健康检查：检测 zmigrate 服务是否可用
 * 2. Token 读取：从 localStorage 获取当前 session token
 * 3. 状态管理：isReady / isError / errorType
 */
export const useZmigrate = (enabled: boolean) => {
  const [loading, setLoading] = useState<boolean>(false);
  const [exception, setException] = useState<ZmigrateExceptionType>(false);
  const verificationIdRef = useRef(0);
  const verificationAbortRef = useRef<AbortController | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  /**
   * 健康检查 - 检测 zmigrate 服务是否已部署并可访问
   * 通过 fetch 请求 /zmigrate-ui/ 入口页面来判断
   */
  const healthCheck = useCallback(
    async (signal: AbortSignal): Promise<boolean> => {
      for (let attempt = 0; attempt < MAX_HEALTH_RETRIES; attempt++) {
        if (signal.aborted) {
          return false;
        }

        const attemptController = new AbortController();
        const abortAttempt = () => attemptController.abort();
        signal.addEventListener("abort", abortAttempt, { once: true });
        const timeoutId = setTimeout(
          () => attemptController.abort(),
          HEALTH_CHECK_TIMEOUT,
        );

        try {
          const response = await fetch(ZMIGRATE_ENTRY, {
            method: "HEAD",
            signal: attemptController.signal,
            cache: "no-cache",
          });

          // 2xx 或 3xx 都认为服务可用
          if (
            response.ok ||
            (response.status >= 300 && response.status < 400)
          ) {
            return true;
          }
        } catch {
          // 网络错误或超时
        } finally {
          clearTimeout(timeoutId);
          signal.removeEventListener("abort", abortAttempt);
        }

        if (signal.aborted) {
          return false;
        }

        // 非最后一次尝试时等待后重试（无论是网络错误还是非 OK 响应）
        if (attempt < MAX_HEALTH_RETRIES - 1) {
          await new Promise<void>((resolve) => {
            let settled = false;
            const finishDelay = () => {
              if (settled) {
                return;
              }
              settled = true;
              clearTimeout(retryTimeoutId);
              signal.removeEventListener("abort", finishDelay);
              resolve();
            };
            const retryTimeoutId = setTimeout(finishDelay, HEALTH_RETRY_DELAY);
            signal.addEventListener("abort", finishDelay, { once: true });
          });
        }
      }
      return false;
    },
    [],
  );

  /**
   * 获取当前 session token
   * zmigrate 使用 ZSV 的 session，直接从 localStorage 读取
   */
  const getToken = useCallback((): string => {
    return localStorage.getItem("sessionId") || "";
  }, []);

  /**
   * 验证 zmigrate 服务是否可用
   */
  const verify = useCallback(async () => {
    const verificationId = ++verificationIdRef.current;
    verificationAbortRef.current?.abort();
    if (!enabled) {
      verificationAbortRef.current = null;
      setLoading(false);
      setException(false);
      return;
    }
    const verificationController = new AbortController();
    verificationAbortRef.current = verificationController;

    setLoading(true);
    setException(false);

    // 1. 检查 token 是否存在
    const token = getToken();
    if (!token) {
      setLoading(false);
      setException("AUTH_FAILED");
      return;
    }

    // 2. 健康检查
    const isHealthy = await healthCheck(verificationController.signal);
    if (verificationId !== verificationIdRef.current || !enabledRef.current) {
      return;
    }
    if (!isHealthy) {
      setLoading(false);
      setException("SERVICE_UNAVAILABLE");
      return;
    }

    // 3. 服务可用，准备就绪
    setLoading(false);
    setException(false);
  }, [enabled, getToken, healthCheck]);

  /**
   * 标记挂载失败
   */
  const setMountFailed = useCallback(() => {
    if (!enabledRef.current) {
      return;
    }
    setException("MOUNT_FAILED");
    setLoading(false);
  }, []);

  // 准入通过后才验证微应用服务；准入撤销时废弃尚未完成的旧请求。
  useEffect(() => {
    if (!enabled) {
      verificationIdRef.current += 1;
      verificationAbortRef.current?.abort();
      verificationAbortRef.current = null;
      setLoading(false);
      setException(false);
      return;
    }

    void verify();
    return () => {
      verificationIdRef.current += 1;
      verificationAbortRef.current?.abort();
      verificationAbortRef.current = null;
    };
  }, [enabled, verify]);

  return {
    loading,
    exception,
    verify,
    getToken,
    setMountFailed,
    isReady: !loading && !exception,
    isError: !!exception,
    errorType: exception,
  };
};
