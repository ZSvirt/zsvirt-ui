const tabLoginRequiredKey = "zsv:tab-login-required";

export function isTabLoginRequired() {
  return sessionStorage.getItem(tabLoginRequiredKey) === "true";
}

export function startTabSession(sessionId: string) {
  localStorage.setItem("sessionId", sessionId);
  sessionStorage.removeItem(tabLoginRequiredKey);
}

export function endTabSession(
  sessionId: string | null,
  clearTabStorage = false,
) {
  if (clearTabStorage) sessionStorage.clear();
  // Keep this tab signed out across navigation even when another tab is signed in.
  sessionStorage.setItem(tabLoginRequiredKey, "true");
  if (localStorage.getItem("sessionId") !== sessionId) return;

  for (const key of [
    "sessionId",
    "currentUser",
    "loginType",
    "systemView",
    "usertype",
    "TOKEN",
    "authList",
    "agentVoucher",
  ]) {
    localStorage.removeItem(key);
  }
  if (clearTabStorage) localStorage.removeItem("currentZone");
}
