import FingerprintJS from "@fingerprintjs/fingerprintjs";
import { act, cleanup, renderHook, screen } from "@testing-library/react";
import MD5 from "crypto-js/md5";
import { Component, createElement, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { useCheckFingerprint } from "../index";

// 模拟 FingerprintJS
vi.mock("@fingerprintjs/fingerprintjs", () => ({
  default: {
    load: vi.fn().mockResolvedValue({
      get: vi.fn().mockResolvedValue({
        components: {
          fonts: { value: ["Arial"] },
          domBlockers: { value: false },
          audio: { value: "test_audio" },
          screenFrame: { value: [0, 0, 0, 0] },
          canvas: { value: "test_canvas" },
          osCpu: { value: "test_cpu" },
          languages: { value: ["zh-CN"] },
          colorDepth: { value: 24 },
          deviceMemory: { value: 8 },
          screenResolution: { value: [1920, 1080] },
          hardwareConcurrency: { value: 8 },
          timezone: { value: "Asia/Shanghai" },
          platform: { value: "Win32" },
        },
      }),
    }),
    hashComponents: vi.fn().mockReturnValue("mock_fingerprint"),
  },
}));

// 模拟 localStorage
const mockLocalStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
};
Object.defineProperty(window, "localStorage", {
  value: mockLocalStorage,
});

// 模拟 window.logManager
const mockLogManager = {
  log: vi.fn<(data: Record<string, unknown>) => void>(),
};
Object.defineProperty(window, "logManager", {
  value: mockLogManager,
});

interface BoundaryProps {
  children?: ReactNode;
  onError(error: Error): void;
}

class FingerprintBoundary extends Component<
  BoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  render() {
    return this.state.failed
      ? createElement("div", { role: "alert" }, "检查失败")
      : this.props.children;
  }
}

describe("useCheckFingerprint", () => {
  const mockHistory = {
    push: vi.fn(),
  };
  const localKey = "test_fp_key";
  const version = "1.0.0";
  const product = "test_product";

  beforeEach(() => {
    vi.clearAllMocks();
    mockLocalStorage.getItem.mockClear();
    mockLocalStorage.setItem.mockClear();
    mockLocalStorage.removeItem.mockClear();
    mockLogManager.log.mockClear();
    vi.useFakeTimers(); // 使用假定时器
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("应该在首次运行时设置指纹", async () => {
    mockLocalStorage.getItem.mockImplementation((key) => {
      if (key === "sessionId") {
        return "test_session_id";
      }
      return null;
    });

    renderHook(() =>
      useCheckFingerprint(mockHistory, localKey, version, product),
    );

    await vi.runAllTimersAsync();

    expect(mockLocalStorage.setItem).toHaveBeenCalledTimes(1);
    expect(mockHistory.push).not.toHaveBeenCalled();

    // 验证存储的指纹格式是否正确
    const storedHash = MD5("test_session_idmock_fingerprint").toString();
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith(localKey, storedHash);
  });

  it("指纹不匹配时返回登录页，日志不包含会话、URL 或指纹摘要", async () => {
    const oldHash = "old_hash";
    mockLocalStorage.getItem.mockImplementation((key) => {
      if (key === "sessionId") {
        return "test_session_id";
      }
      if (key === localKey) {
        return oldHash;
      }
      return null;
    });

    renderHook(() =>
      useCheckFingerprint(mockHistory, localKey, version, product),
    );

    await vi.runAllTimersAsync();

    const payload = mockLogManager.log.mock.calls[0]?.[0];
    expect(payload).toHaveProperty("origin", window.location.origin);
    expect(payload).not.toHaveProperty("sessionId");
    expect(payload).not.toHaveProperty("href");
    expect(JSON.stringify(payload)).not.toContain("test_session_id");
    expect(JSON.stringify(payload)).not.toContain(oldHash);
    expect(JSON.stringify(payload)).not.toContain(
      MD5("test_session_idmock_fingerprint").toString(),
    );

    // 验证重定向
    expect(mockHistory.push).toHaveBeenCalledWith("/login");
  });

  it("当指纹匹配时不应该重定向", async () => {
    const mockFp = "mock_fingerprint";
    const mockHash = MD5(`test_session_id${mockFp}`).toString();

    mockLocalStorage.getItem.mockImplementation((key) => {
      if (key === "sessionId") {
        return "test_session_id";
      }
      if (key === localKey) {
        return mockHash;
      }
      return null;
    });

    renderHook(() =>
      useCheckFingerprint(mockHistory, localKey, version, product),
    );

    await vi.runAllTimersAsync();

    expect(mockHistory.push).not.toHaveBeenCalled();
    expect(mockLogManager.log).not.toHaveBeenCalled();
  });

  it("指纹采集失败向错误边界传播原始 cause", async () => {
    const cause = new Error("Failed to load fingerprint");
    vi.spyOn(FingerprintJS, "load").mockRejectedValueOnce(cause);
    const errors: Error[] = [];
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        FingerprintBoundary,
        { onError: (error) => errors.push(error) },
        children,
      );

    renderHook(
      () => useCheckFingerprint(mockHistory, localKey, version, product),
      { wrapper },
    );

    await act(async () => {
      await vi.runAllTimersAsync();
    });
    screen.getByRole("alert");
    expect(errors[0]?.cause).toBe(cause);
    expect(mockHistory.push).not.toHaveBeenCalled();
  });

  it("logger 抛错不阻断指纹不匹配的登录跳转，并保留错误 cause", async () => {
    const cause = new Error("Logger unavailable");
    mockLogManager.log.mockImplementationOnce(() => {
      throw cause;
    });
    mockLocalStorage.getItem.mockImplementation((key) =>
      key === "sessionId" ? "test_session_id" : "mismatched-fingerprint",
    );
    const errors: Error[] = [];
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        FingerprintBoundary,
        { onError: (error) => errors.push(error) },
        children,
      );

    renderHook(
      () => useCheckFingerprint(mockHistory, localKey, version, product),
      { wrapper },
    );

    await act(async () => {
      await vi.runAllTimersAsync();
    });
    expect(mockHistory.push).toHaveBeenCalledWith("/login");
    screen.getByRole("alert");
    expect(errors[0]?.cause).toBe(cause);
  });
});
