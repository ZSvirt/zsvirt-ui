// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";

import { endTabSession, startTabSession } from "../src/tab-session";
import { flatStorage } from "../src/utils";

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("session persistence across tabs", () => {
  it("restores the existing local-storage session in a fresh tab", () => {
    const currentUser = { username: "admin", sessionId: "active-session" };
    localStorage.setItem("sessionId", currentUser.sessionId);
    localStorage.setItem("currentUser", JSON.stringify(currentUser));
    localStorage.setItem("systemView", '"Admin"');

    expect(flatStorage.getItem().state).toMatchObject({
      currentUser,
      systemView: "Admin",
    });
  });

  it("hydrates only the shared session ID when the cached identity belongs to another session", () => {
    const staleUser = {
      accountUuid: "old-account",
      sessionId: "expired-session",
    };
    localStorage.setItem("sessionId", "active-session");
    localStorage.setItem("currentUser", JSON.stringify(staleUser));
    localStorage.setItem("systemView", '"Admin"');
    localStorage.setItem("agentVoucher", '"stale-voucher"');

    const { state } = flatStorage.getItem();
    expect(state.currentUser).toEqual({ sessionId: "active-session" });
    expect(state).not.toHaveProperty("systemView");
    expect(state).not.toHaveProperty("agentVoucher");

    flatStorage.setItem("platform", { state });
    expect(localStorage.getItem("currentUser")).toBe(JSON.stringify(staleUser));
    expect(localStorage.getItem("sessionId")).toBe("active-session");
  });

  it("keeps a newer user and view through a stale tab update and login initialization", () => {
    const activeUser = { username: "admin", sessionId: "active-session" };
    localStorage.setItem("sessionId", activeUser.sessionId);
    localStorage.setItem("currentUser", JSON.stringify(activeUser));
    localStorage.setItem("systemView", '"Admin"');

    flatStorage.setItem("platform", {
      state: {
        currentUser: { sessionId: "expired-session" },
        systemView: "Normal",
      },
    });
    expect(flatStorage.getItem().state).toMatchObject({
      currentUser: activeUser,
      systemView: "Admin",
    });

    endTabSession("expired-session");
    expect(flatStorage.getItem().state).not.toHaveProperty("currentUser");
    flatStorage.setItem("platform", {
      state: { currentUser: {}, systemView: "Normal" },
    });
    expect(localStorage.getItem("currentUser")).toBe(
      JSON.stringify(activeUser),
    );
    expect(localStorage.getItem("systemView")).toBe('"Admin"');

    const newUser = {
      accountUuid: "new-account",
      username: "new-user",
      sessionId: "new-session",
    };
    startTabSession(newUser.sessionId);
    flatStorage.setItem("platform", { state: { currentUser: newUser } });
    expect(flatStorage.getItem().state.currentUser).toEqual(newUser);
  });
});
