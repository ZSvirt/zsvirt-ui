import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useLoginRedirectStore } from "../../store/use-login-redirect-store";
import LoginRedirectModal from "./login-redirect-modal";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useNavigate: () => navigate,
}));

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogWeak: ({ onConfirm }: { onConfirm: () => void }) => (
    <button type="button" onClick={onConfirm}>
      confirm
    </button>
  ),
}));

afterEach(() => {
  cleanup();
  useLoginRedirectStore.setState({
    visible: false,
    forceLogout: false,
    sessionId: null,
  });
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

function confirmLoginDialog(
  path: string,
  forceLogout = false,
  sessionId: string | null = null,
) {
  const assign = vi.fn();
  window.history.replaceState(null, "", path);
  vi.stubGlobal("location", { ...window.location, assign });
  useLoginRedirectStore.setState({ visible: true, forceLogout, sessionId });
  render(
    <IntlProvider locale="en">
      <MemoryRouter>
        <LoginRedirectModal />
      </MemoryRouter>
    </IntlProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "confirm" }));
  return assign;
}

const resourcePath =
  "/virtualization-resource/root-node/detail?uuid=-1&navView=resource#cluster";
const resourceLogin = `/login?redirect=${encodeURIComponent(resourcePath)}`;

describe("login redirect dialog", () => {
  it("clears the expired shared session while retaining current-tab navigation", () => {
    localStorage.setItem("currentUser", "user1");
    localStorage.setItem("loginType", "local");
    localStorage.setItem("TOKEN", "login-token");
    localStorage.setItem("sessionId", "shared-session");
    localStorage.setItem("authList", "previous-privileges");
    sessionStorage.setItem("resource_active_left_nav", "host");

    const assign = confirmLoginDialog(resourcePath, false, "shared-session");

    expect(assign).toHaveBeenCalledExactlyOnceWith(resourceLogin);
    expect(navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem("currentUser")).toBeNull();
    expect(localStorage.getItem("loginType")).toBeNull();
    expect(localStorage.getItem("TOKEN")).toBeNull();
    expect(localStorage.getItem("sessionId")).toBeNull();
    expect(localStorage.getItem("authList")).toBeNull();
    expect(sessionStorage.getItem("resource_active_left_nav")).toBe("host");
  });

  it("preserves a newer session when the expired tab confirms", () => {
    const currentUser = JSON.stringify({ sessionId: "active-session" });
    localStorage.setItem("currentUser", currentUser);
    localStorage.setItem("sessionId", "active-session");
    localStorage.setItem("loginType", '"IAM1"');
    localStorage.setItem("TOKEN", "active-token");
    localStorage.setItem("authList", "active-privileges");

    const assign = confirmLoginDialog(resourcePath, false, "expired-session");

    expect(assign).toHaveBeenCalledExactlyOnceWith(resourceLogin);
    expect(localStorage.getItem("currentUser")).toBe(currentUser);
    expect(localStorage.getItem("sessionId")).toBe("active-session");
    expect(localStorage.getItem("loginType")).toBe('"IAM1"');
    expect(localStorage.getItem("TOKEN")).toBe("active-token");
    expect(localStorage.getItem("authList")).toBe("active-privileges");
  });

  it.each(["/", "/login", "/exception/401"])(
    "opens login directly from %s on timeout",
    (path) => {
      expect(confirmLoginDialog(path)).toHaveBeenCalledExactlyOnceWith(
        "/login",
      );
    },
  );

  it("keeps the existing forced-logout navigation from a resource page", () => {
    expect(confirmLoginDialog(resourcePath, true)).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(resourceLogin);
  });

});
