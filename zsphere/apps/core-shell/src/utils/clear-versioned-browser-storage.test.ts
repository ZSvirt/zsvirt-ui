import { afterEach, expect, it } from "vitest";

import { clearVersionedBrowserStorage } from "./clear-versioned-browser-storage";

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

it("keeps the chosen language but invalidates session and search data on upgrade", () => {
  localStorage.setItem("locale", '"en-US"');
  localStorage.setItem("umi_locale", "en-US");
  localStorage.setItem("searchHistory", "{}");
  sessionStorage.setItem("session-cache", "stale");

  clearVersionedBrowserStorage();

  expect(localStorage.getItem("locale")).toBe('"en-US"');
  expect(localStorage.getItem("umi_locale")).toBe("en-US");
  expect(localStorage.getItem("searchHistory")).toBeNull();
  expect(sessionStorage.getItem("session-cache")).toBeNull();
});
