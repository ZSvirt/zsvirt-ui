// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type * as ZstackDesign from "@zstack/design";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { createIntl, RawIntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import englishMessages from "../../../../../../packages/i18n/src/zstack/zsv/locale/en-US.json";
import chineseMessages from "../../../../../../packages/i18n/src/zstack/zsv/locale/zh-CN.json";

interface TestUpdateQueryState {
  called: boolean;
  data?: {
    checkTelemetryUpdate: {
      version?: string | null;
      currentVersion?: string | null;
      releaseNotesEn?: string | null;
      releaseNotesZh?: string | null;
    };
  };
  loading: boolean;
  error: Error | null;
}

const queryMocks = vi.hoisted(() => {
  const getDefaultUpdateQueryState = (): TestUpdateQueryState => ({
    called: true,
    data: {
      checkTelemetryUpdate: {
        version: "5.2.0",
        currentVersion: "5.1.0",
        releaseNotesEn: "Release note from API",
        releaseNotesZh: "来自接口的版本更新内容",
      },
    },
    loading: false,
    error: null,
  });

  const mocks = {
    isSystemAdmin: true,
    sessionId: undefined as string | undefined,
    checkUpdate: vi.fn(),
    getDefaultUpdateQueryState,
    queryState: getDefaultUpdateQueryState(),
  };

  mocks.checkUpdate.mockImplementation(() =>
    Promise.resolve({
      data: mocks.queryState.data,
    }),
  );

  return mocks;
});

interface MockButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  variant?: string;
}

vi.mock("@apollo/client", () => ({
  gql: (strings: TemplateStringsArray) => strings.join(""),
  useLazyQuery: () => [queryMocks.checkUpdate, queryMocks.queryState],
}));

vi.mock("@zstack/design", async (importOriginal) => {
  const actual = await importOriginal<typeof ZstackDesign>();

  return {
    ...actual,
    Alert: ({
      children,
      className: _className,
      variant,
    }: {
      children: ReactNode;
      className?: string;
      variant?: string;
    }) => <div data-alert-variant={variant}>{children}</div>,
    Button: ({
      children,
      loading: _loading,
      variant: _variant,
      ...props
    }: MockButtonProps) => (
      <button type="button" {...props}>
        {children}
      </button>
    ),
  };
});

vi.mock("@zstack/icon", () => ({
  Icon: ({
    type,
    ...props
  }: { type: string } & HTMLAttributes<HTMLElement>) => (
    <span data-icon={type} {...props} />
  ),
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogBase: ({
    children,
    footer,
    setVisible,
    title,
    visible,
  }: {
    children: ReactNode;
    footer: ReactNode;
    setVisible: (visible: boolean) => void;
    title: ReactNode;
    visible: boolean;
  }) =>
    visible ? (
      <div role="dialog" aria-label={String(title)}>
        <button type="button" onClick={() => setVisible(false)}>
          shell close
        </button>
        {children}
        {footer}
      </div>
    ) : null,
  Spinner: () => <div>loading</div>,
}));

vi.mock("./hooks/use-user-identity", () => ({
  useUserIdentity: () => ({
    isSystemAdmin: queryMocks.isSystemAdmin,
    sessionId: queryMocks.sessionId,
  }),
}));

import UpdateCheck from "./update-check";

const renderUpdateCheck = (locale: "en-US" | "zh-CN" = "en-US") => {
  const intl = createIntl({
    locale,
    messages: locale === "zh-CN" ? chineseMessages : englishMessages,
  });

  return render(
    <RawIntlProvider value={intl}>
      <UpdateCheck />
    </RawIntlProvider>,
  );
};

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.clearAllMocks();
  queryMocks.isSystemAdmin = true;
  queryMocks.sessionId = undefined;
  queryMocks.queryState = queryMocks.getDefaultUpdateQueryState();
  queryMocks.checkUpdate.mockReset();
  queryMocks.checkUpdate.mockImplementation(() =>
    Promise.resolve({
      data: queryMocks.queryState.data,
    }),
  );
});

describe("UpdateCheck", () => {
  it("silently checks once after login and does nothing when the current version is latest", async () => {
    queryMocks.sessionId = "session-latest";
    queryMocks.queryState = {
      called: true,
      data: {
        checkTelemetryUpdate: {
          version: "5.2.0",
          currentVersion: "5.2.0",
          releaseNotesEn: null,
          releaseNotesZh: null,
        },
      },
      loading: false,
      error: null,
    };

    renderUpdateCheck();

    await waitFor(() =>
      expect(queryMocks.checkUpdate).toHaveBeenCalledTimes(1),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not automatically check again after refreshing within the same login session", async () => {
    queryMocks.sessionId = "session-refresh";

    renderUpdateCheck();

    expect(
      await screen.findByRole("dialog", { name: "Check for Updates" }),
    ).toBeTruthy();
    expect(queryMocks.checkUpdate).toHaveBeenCalledTimes(1);

    cleanup();
    queryMocks.checkUpdate.mockClear();

    renderUpdateCheck();

    await new Promise((resolve) => window.setTimeout(resolve, 0));
    expect(queryMocks.checkUpdate).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("silently retries the automatic check once and opens release notes when retry finds a new version", async () => {
    queryMocks.sessionId = "session-new-after-retry";
    queryMocks.queryState = {
      called: false,
      data: undefined,
      loading: false,
      error: null,
    };
    queryMocks.checkUpdate
      .mockRejectedValueOnce(new Error("temporary unreachable"))
      .mockResolvedValueOnce({
        data: {
          checkTelemetryUpdate: {
            version: "5.2.0",
            currentVersion: "5.1.0",
            releaseNotesEn: "Release note from API",
            releaseNotesZh: "来自接口的版本更新内容",
          },
        },
      });

    renderUpdateCheck();

    expect(
      await screen.findByRole("dialog", { name: "Check for Updates" }),
    ).toBeTruthy();
    expect(queryMocks.checkUpdate).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Release Notes")).toBeTruthy();
    expect(screen.getByText("Release note from API")).toBeTruthy();
  });

  it("automatically opens release notes after a non-system-admin login when a new version exists", async () => {
    queryMocks.isSystemAdmin = false;
    queryMocks.sessionId = "normal-user-session";
    queryMocks.queryState = {
      called: false,
      data: undefined,
      loading: false,
      error: null,
    };
    queryMocks.checkUpdate.mockResolvedValueOnce({
      data: {
        checkTelemetryUpdate: {
          version: "5.2.0",
          currentVersion: "5.1.0",
          releaseNotesEn: "Release note from API",
          releaseNotesZh: "来自接口的版本更新内容",
        },
      },
    });

    renderUpdateCheck();

    expect(
      await screen.findByRole("dialog", { name: "Check for Updates" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Check for Updates" }),
    ).toBeNull();
    expect(screen.getByText("Release note from API")).toBeTruthy();
  });

  it("silently ignores the automatic check after one retry failure", async () => {
    queryMocks.sessionId = "session-failed";
    queryMocks.queryState = {
      called: false,
      data: undefined,
      loading: false,
      error: null,
    };
    queryMocks.checkUpdate
      .mockRejectedValueOnce(new Error("first failure"))
      .mockRejectedValueOnce(new Error("second failure"));

    renderUpdateCheck();

    await waitFor(() =>
      expect(queryMocks.checkUpdate).toHaveBeenCalledTimes(2),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.queryByText("Update check failed. Try again later."),
    ).toBeNull();
  });

  it("opens a confirmation dialog before loading update information", () => {
    queryMocks.queryState = {
      called: false,
      data: undefined,
      loading: false,
      error: null,
    };

    renderUpdateCheck();

    fireEvent.click(screen.getByRole("button", { name: "Check for Updates" }));

    expect(queryMocks.checkUpdate).not.toHaveBeenCalled();
    expect(
      screen.getByRole("dialog", { name: "Check for Updates" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "The system will compare the current cluster version with the official latest version. Update checks only report anonymized version and device identifiers processed locally, and do not include hostnames, IP addresses, or business data.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Confirm and Check for Updates" }),
    ).toBeTruthy();
  });

  it("loads update information after confirmation", async () => {
    renderUpdateCheck();

    fireEvent.click(screen.getByRole("button", { name: "Check for Updates" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm and Check for Updates" }),
    );

    await waitFor(() =>
      expect(queryMocks.checkUpdate).toHaveBeenCalledTimes(1),
    );
    expect(screen.getByText("v5.1.0")).toBeTruthy();
    expect(screen.getByText("v5.2.0")).toBeTruthy();
    expect(screen.getByText("Release Notes")).toBeTruthy();
    expect(screen.getByText("Release note from API")).toBeTruthy();
  });

  it("shows the current-latest state when the backend returns the same version", async () => {
    queryMocks.queryState = {
      called: true,
      data: {
        checkTelemetryUpdate: {
          version: "5.2.0",
          currentVersion: "5.2.0",
          releaseNotesEn: null,
          releaseNotesZh: null,
        },
      },
      loading: false,
      error: null,
    };

    renderUpdateCheck();

    fireEvent.click(screen.getByRole("button", { name: "Check for Updates" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm and Check for Updates" }),
    );

    await waitFor(() =>
      expect(
        screen.getByText("The current version is already the latest version."),
      ).toBeTruthy(),
    );
    expect(
      screen
        .getByText("The current version is already the latest version.")
        .closest('[data-alert-variant="positive"]'),
    ).toBeTruthy();
    const currentVersionLabel = screen.getByText("Current Version:");
    const latestAlert = screen.getByText(
      "The current version is already the latest version.",
    );

    expect(currentVersionLabel).toBeTruthy();
    expect(
      currentVersionLabel.compareDocumentPosition(latestAlert) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getAllByText("v5.2.0")).toHaveLength(1);
    expect(screen.queryByText("Latest Version")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    { error: new Error("GraphQL update failure") },
    { errors: [{ message: "GraphQL update failure" }] },
  ])(
    "ends checking when GraphQL reports an error alongside stale data: %o",
    async (failure) => {
      queryMocks.checkUpdate.mockResolvedValue({
        data: queryMocks.queryState.data,
        ...failure,
      });
      renderUpdateCheck();
      fireEvent.click(
        screen.getByRole("button", { name: "Check for Updates" }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Confirm and Check for Updates" }),
      );

      expect(
        await screen.findByText("Update check failed. Try again later."),
      ).toBeTruthy();
      expect(screen.queryByText("loading")).toBeNull();
      expect(
        screen.queryByText(
          "The current version is already the latest version.",
        ),
      ).toBeNull();
      expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
    },
  );

  it.each(["success", "failure"])(
    "shares the pending automatic check and its retry with a manual check: %s",
    async (outcome) => {
      queryMocks.sessionId = "session-pending";
      queryMocks.queryState = {
        called: true,
        data: undefined,
        loading: true,
        error: null,
      };
      const nextResult = { data: queryMocks.getDefaultUpdateQueryState().data };
      const firstAttempt = Promise.withResolvers<unknown>();
      const retryAttempt = Promise.withResolvers<unknown>();
      queryMocks.checkUpdate
        .mockReturnValueOnce(firstAttempt.promise)
        .mockReturnValueOnce(retryAttempt.promise)
        .mockResolvedValueOnce(nextResult);

      renderUpdateCheck();
      fireEvent.click(
        screen.getByRole("button", { name: "Check for Updates" }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Confirm and Check for Updates" }),
      );
      expect(screen.getByText("loading")).toBeTruthy();
      expect(queryMocks.checkUpdate).toHaveBeenCalledTimes(1);

      firstAttempt.reject(new Error("first attempt failed"));
      await waitFor(() =>
        expect(queryMocks.checkUpdate).toHaveBeenCalledTimes(2),
      );
      expect(screen.getByText("loading")).toBeTruthy();

      if (outcome === "success") {
        retryAttempt.resolve(nextResult);
        expect(await screen.findByText("Release note from API")).toBeTruthy();
      } else {
        retryAttempt.reject(new Error("retry failed"));
        expect(
          await screen.findByText("Update check failed. Try again later."),
        ).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
        expect(await screen.findByText("Release note from API")).toBeTruthy();
        expect(queryMocks.checkUpdate).toHaveBeenCalledTimes(3);
      }
      expect(screen.queryByText("loading")).toBeNull();
    },
  );

  it("shows the failure state when the backend update check fails", async () => {
    queryMocks.queryState = {
      called: true,
      data: undefined,
      loading: false,
      error: new Error("Telemetry Cloud is unreachable"),
    };

    renderUpdateCheck();

    fireEvent.click(screen.getByRole("button", { name: "Check for Updates" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm and Check for Updates" }),
    );

    const errorAlertText = await screen.findByText(
      "Update check failed. Try again later.",
    );
    const currentVersionLabel = screen.getByText("Current Version:");

    expect(currentVersionLabel).toBeTruthy();
    expect(screen.getByText("--")).toBeTruthy();
    expect(
      currentVersionLabel.compareDocumentPosition(errorAlertText) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Unable to connect to the update server. Check the network and try again.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
    expect(screen.queryByText("v5.2.0")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders Markdown release notes including GFM syntax and safe external links", async () => {
    queryMocks.sessionId = "session-markdown";
    queryMocks.queryState = {
      called: true,
      data: {
        checkTelemetryUpdate: {
          version: "1.2.0",
          currentVersion: "1.0.0",
          releaseNotesEn: [
            "# ZSvirt 1.2.0 Highlights",
            "",
            "## Installation & Storage",
            "",
            "1. **Slim ISO** reduced from ~~5 GB~~ to `3 GB`.",
            "2. Added [Ceph 21 guide](https://docs.zstack.io/zsvirt) and [Support](mailto:support@zstack.io).",
            "",
            "> Back up cluster configuration before upgrading.",
            "",
            "| Module | Update |",
            "| --- | --- |",
            "| Storage | Ceph 21 support |",
            "",
            "```bash",
            "zsvirt-upgrade --check",
            "```",
          ].join("\n"),
          releaseNotesZh: "## 更新亮点\n\n- 支持 **Markdown** 渲染",
        },
      },
      loading: false,
      error: null,
    };

    renderUpdateCheck("en-US");

    const dialog = await screen.findByRole("dialog", {
      name: "Check for Updates",
    });

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "ZSvirt 1.2.0 Highlights",
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { level: 2, name: "Installation & Storage" }),
    ).toBeTruthy();
    expect(dialog.querySelector("strong")?.textContent).toBe("Slim ISO");
    expect(dialog.querySelector("del")?.textContent).toBe("5 GB");
    expect(dialog.querySelector("pre > code")?.textContent).toContain(
      "zsvirt-upgrade --check",
    );
    expect(dialog.querySelector("blockquote")?.textContent).toContain(
      "Back up cluster configuration before upgrading.",
    );
    expect(dialog.querySelector("table th")?.textContent).toBe("Module");
    expect(dialog.querySelector("table td")?.textContent).toBe("Storage");

    const docsLink = screen.getByRole("link", { name: "Ceph 21 guide" });
    expect(docsLink.getAttribute("href")).toBe("https://docs.zstack.io/zsvirt");
    expect(docsLink.getAttribute("target")).toBe("_blank");
    expect(docsLink.getAttribute("rel")).toBe("noopener noreferrer");

    const mailLink = screen.getByRole("link", { name: "Support" });
    expect(mailLink.getAttribute("href")).toBe("mailto:support@zstack.io");
    expect(mailLink.getAttribute("target")).toBeNull();
  });

  it("renders Chinese Markdown release notes when locale is zh-CN", async () => {
    queryMocks.sessionId = "session-markdown-zh";
    queryMocks.queryState = {
      called: true,
      data: {
        checkTelemetryUpdate: {
          version: "1.2.0",
          currentVersion: "1.0.0",
          releaseNotesEn: "English note",
          releaseNotesZh:
            "## 一、更灵活的安装与部署\n\n- 支持 **Ceph 21** 超融合部署",
        },
      },
      loading: false,
      error: null,
    };

    renderUpdateCheck("zh-CN");

    const dialog = await screen.findByRole("dialog", { name: "检查更新" });
    expect(
      screen.getByRole("heading", { level: 2, name: "一、更灵活的安装与部署" }),
    ).toBeTruthy();
    expect(dialog.querySelector("strong")?.textContent).toBe("Ceph 21");
    expect(screen.queryByText("English note")).toBeNull();
  });

  it("blocks raw HTML injection and unsafe URL schemes in release notes", async () => {
    queryMocks.sessionId = "session-markdown-security";
    queryMocks.queryState = {
      called: true,
      data: {
        checkTelemetryUpdate: {
          version: "1.2.0",
          currentVersion: "1.0.0",
          releaseNotesEn: [
            "<script>window.__xss = true</script>",
            '<img src="x" onerror="window.__xss = true" />',
            "[bad js](javascript:alert(1))",
            "[bad data](data:text/html,<script>alert(1)</script>)",
            "[bad proto](//evil.example/payload)",
            "[bad rel](/internal/path)",
            "![bad img](javascript:alert(1))",
            "![bad svg](data:image/svg+xml,<svg/>)",
            "![safe img](https://cdn.zstack.io/release.png)",
          ].join("\n\n"),
          releaseNotesZh: null,
        },
      },
      loading: false,
      error: null,
    };

    renderUpdateCheck("en-US");

    const dialog = await screen.findByRole("dialog", {
      name: "Check for Updates",
    });

    expect(dialog.querySelector("script")).toBeNull();
    expect(dialog.querySelectorAll("a")).toHaveLength(0);
    expect(screen.getByText("bad js")).toBeTruthy();
    expect(screen.getByText("bad data")).toBeTruthy();
    expect(screen.getByText("bad proto")).toBeTruthy();
    expect(screen.getByText("bad rel")).toBeTruthy();

    const images = dialog.querySelectorAll("img");
    expect(images).toHaveLength(1);
    expect(images[0]?.getAttribute("src")).toBe(
      "https://cdn.zstack.io/release.png",
    );
    expect(images[0]?.getAttribute("loading")).toBe("lazy");
  });

  it("keeps legacy plain-text section headings separated from preceding numbered lists", async () => {
    queryMocks.sessionId = "session-legacy-txt";
    queryMocks.queryState = {
      called: true,
      data: {
        checkTelemetryUpdate: {
          version: "1.2.0",
          currentVersion: "1.0.0",
          releaseNotesEn: null,
          releaseNotesZh: [
            "ZSvirt 1.2.0 更新亮点",
            "一、更灵活的安装与部署",
            "1. ISO 安装包从 5 GB 多精简至 3 GB 多。",
            "2. 新增对开源版 Ceph 21 的支持。",
            "二、更完善的数据保护",
            "1. 虚拟硬盘、快照和备份支持静态加密。",
          ].join("\n"),
        },
      },
      loading: false,
      error: null,
    };

    renderUpdateCheck("zh-CN");

    const dialog = await screen.findByRole("dialog", { name: "检查更新" });
    const orderedLists = dialog.querySelectorAll("ol");
    expect(orderedLists).toHaveLength(2);
    expect(orderedLists[0]?.querySelectorAll("li")).toHaveLength(2);
    expect(orderedLists[1]?.querySelectorAll("li")).toHaveLength(1);
    expect(orderedLists[0]?.textContent).not.toContain("二、更完善的数据保护");
    expect(screen.getByText("二、更完善的数据保护")).toBeTruthy();
  });

  it("hides the release notes section when content is blank whitespace", async () => {
    queryMocks.sessionId = "session-blank-notes";
    queryMocks.queryState = {
      called: true,
      data: {
        checkTelemetryUpdate: {
          version: "1.2.0",
          currentVersion: "1.0.0",
          releaseNotesEn: "  \r\n\t  ",
          releaseNotesZh: "   ",
        },
      },
      loading: false,
      error: null,
    };

    renderUpdateCheck("en-US");

    await screen.findByRole("dialog", { name: "Check for Updates" });
    expect(screen.queryByText("Release Notes")).toBeNull();
  });

  it("does not render for non-system-admin users", () => {
    queryMocks.isSystemAdmin = false;

    renderUpdateCheck();

    expect(
      screen.queryByRole("button", { name: "Check for Updates" }),
    ).toBeNull();
  });
});
