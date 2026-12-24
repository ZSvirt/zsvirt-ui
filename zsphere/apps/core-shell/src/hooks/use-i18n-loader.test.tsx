import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { platformStore as PlatformStore } from "@zstack/zsphere-platform-store";
import {
  getLocalePreferenceFromStorage,
  setLocaleToStorage,
  type LanguagePackCatalog,
  type PublishedLanguagePack,
} from "@zstack/zsphere-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createDeferred } from "../utils/deferred.test-helper";
import type { useI18nLoader as LoaderHook } from "./use-i18n-loader";

let useI18nLoader: typeof LoaderHook;
let platformStore: typeof PlatformStore;
const fetchMock = vi.fn<typeof fetch>();
const catalogPath = "/api/zsv/language-packs";
const templateRevision = "a".repeat(64);
const nextTemplateRevision = "b".repeat(64);
const frenchPack: PublishedLanguagePack = {
  locale: "fr-FR",
  label: "Français",
  revision: "00000000-0000-4000-8000-000000000001",
  sourceTemplateRevision: templateRevision,
};
const nextFrenchPack: PublishedLanguagePack = {
  ...frenchPack,
  revision: "00000000-0000-4000-8000-000000000002",
};
const germanPack: PublishedLanguagePack = {
  locale: "de-DE",
  label: "Deutsch",
  revision: "00000000-0000-4000-8000-000000000003",
  sourceTemplateRevision: templateRevision,
};
const english = { search: "Search" };
const chinese = { search: "搜索" };
const french = { search: "Rechercher" };
const german = { search: "Suchen" };

function catalog(
  packs = [frenchPack, germanPack],
  revision = templateRevision,
): LanguagePackCatalog {
  return {
    enabled: true,
    templateRevision: revision,
    suggestedLocales: [
      { locale: frenchPack.locale, label: frenchPack.label },
      { locale: germanPack.locale, label: germanPack.label },
      { locale: "it-IT", label: "Italiano" },
    ],
    packs,
  };
}

function mockRequests(
  handle?: (url: URL) => Response | Promise<Response> | undefined,
) {
  fetchMock.mockImplementation(async (request) => {
    const url = new URL(String(request), "http://localhost");
    const response = handle?.(url);
    if (response) return response;

    switch (url.pathname) {
      case catalogPath:
        return Response.json(catalog());
      case `${catalogPath}/template`:
        return Response.json(english, {
          headers: {
            "X-ZSV-Template-Revision": url.searchParams.get("revision") ?? "",
          },
        });
      case `${catalogPath}/fr-FR/messages`:
        return Response.json(french);
      case `${catalogPath}/de-DE/messages`:
        return Response.json(german);
      case "/i18n/zstack/zsv/locale/en-US.json":
        return Response.json(english);
      case "/i18n/zstack/zsv/locale/zh-CN.json":
        return Response.json(chinese);
      default:
        throw new Error(`Unexpected request: ${url}`);
    }
  });
}

async function loadHook(englishOnly = false) {
  // The build flag and dictionary caches are captured on module import.
  vi.resetModules();
  vi.stubGlobal("__ZSV_ENGLISH_ONLY__", englishOnly);
  platformStore = (await import("@zstack/zsphere-platform-store"))
    .platformStore;
  platformStore.setState({ locale: "zh-CN" });
  useI18nLoader = (await import("./use-i18n-loader")).useI18nLoader;
}

function renderLoader(candidates: Parameters<typeof LoaderHook>[0]) {
  return renderHook(() => useI18nLoader(candidates));
}

beforeEach(async () => {
  localStorage.clear();
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.stubGlobal(
    "requestIdleCallback",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelIdleCallback", vi.fn());
  await loadHook();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("publishes the selected built-in dictionary as soon as it arrives", async () => {
  const pending = createDeferred<Response>();
  const pendingCatalog = createDeferred<Response>();
  mockRequests((url) => {
    if (url.pathname === catalogPath) return pendingCatalog.promise;
    if (url.pathname.endsWith("/en-US.json")) return pending.promise;
  });
  const { result } = renderLoader(["en-US", "", "zh-CN"]);
  expect(result.current.active).toBeUndefined();

  await act(async () => pending.resolve(Response.json(english)));
  expect(result.current.active).toMatchObject({
    locale: "en-US",
    messages: english,
  });
  await act(async () => pendingCatalog.resolve(Response.json(catalog())));
});

it.each([
  { urlLocale: "de-DE", locale: "de-DE", messages: german },
  { urlLocale: "", locale: "fr-FR", messages: french },
  { urlLocale: "it-IT", locale: "fr-FR", messages: french },
])(
  "resolves URL '$urlLocale' and saved fr-FR ahead of the store to $locale",
  async ({ urlLocale, locale, messages }) => {
    const pending = createDeferred<Response>();
    setLocaleToStorage("fr-FR");
    mockRequests((url) => {
      if (url.pathname === catalogPath) return pending.promise;
    });
    const { result } = renderLoader([urlLocale, "fr-FR", "zh-CN"]);
    expect(result.current.active).toBeUndefined();
    expect(getLocalePreferenceFromStorage("")).toBe("fr-FR");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([catalogPath]);

    await act(async () => pending.resolve(Response.json(catalog())));
    expect(result.current.active).toMatchObject({ locale, messages });
    expect(platformStore.getState().locale).toBe(locale);
    expect(getLocalePreferenceFromStorage("")).toBe(locale);
  },
);

it.each([
  { locale: "zh-Hant-TW", urlLocale: "zh-Hant-TW", savedLocale: "" },
  { locale: "es-419", urlLocale: "", savedLocale: "es-419" },
  { locale: "fil", urlLocale: "", savedLocale: "fil" },
  { locale: "ru-RU", urlLocale: "", savedLocale: "ru-RU" },
  { locale: "team_ja", urlLocale: "", savedLocale: "team_ja" },
])(
  "loads published $locale from the customer catalog at startup",
  async ({ locale, urlLocale, savedLocale }) => {
    const pack = { ...frenchPack, locale, label: locale };
    const messages = { search: "Translated search" };
    setLocaleToStorage(savedLocale);
    mockRequests((url) => {
      if (url.pathname === catalogPath) return Response.json(catalog([pack]));
      if (url.pathname === `${catalogPath}/${locale}/messages`)
        return Response.json(messages);
    });

    const { result } = renderLoader([urlLocale, savedLocale, "zh-CN"]);
    await waitFor(() =>
      expect(result.current.active).toMatchObject({ locale, messages }),
    );
    expect(getLocalePreferenceFromStorage("")).toBe(locale);
    expect(
      fetchMock.mock.calls.map(([url]) => String(url).split("?")[0]),
    ).toEqual([
      catalogPath,
      `${catalogPath}/${locale}/messages`,
      `${catalogPath}/template`,
    ]);
  },
);

it.each([
  { savedLocale: "", storeLocale: "en-US", locale: "en-US", messages: english },
  {
    savedLocale: "fr-FR",
    storeLocale: "zh-CN",
    locale: "en-US",
    messages: english,
  },
  { savedLocale: "", storeLocale: "", locale: "zh-CN", messages: chinese },
])(
  "uses $locale with an unpublished URL and saved '$savedLocale'",
  async ({ savedLocale, storeLocale, locale, messages }) => {
    if (savedLocale) setLocaleToStorage(savedLocale);
    mockRequests((url) => {
      if (url.pathname === catalogPath) return Response.json(catalog([]));
    });
    const { result } = renderLoader(["it-IT", savedLocale, storeLocale]);

    await waitFor(() =>
      expect(result.current.active).toMatchObject({ locale, messages }),
    );
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      catalogPath,
      `/i18n/zstack/zsv/locale/${locale}.json`,
    ]);
  },
);

it("loads only English in an English-only build and retains the preference", async () => {
  setLocaleToStorage("fr-FR");
  await loadHook(true);
  mockRequests();
  const { result } = renderLoader(["de-DE", "fr-FR", "zh-CN"]);

  await waitFor(() => expect(result.current.active?.locale).toBe("en-US"));
  expect(getLocalePreferenceFromStorage("")).toBe("fr-FR");
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    "/i18n/zstack/zsv/locale/en-US.json",
  ]);
});

it.each([catalogPath, `${catalogPath}/fr-FR/messages`])(
  "keeps the saved customer language when startup request %s fails",
  async (failedPath) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    setLocaleToStorage("fr-FR");
    mockRequests((url) => {
      if (url.pathname === failedPath) {
        return Response.json({ code: "PACK_UNAVAILABLE" }, { status: 503 });
      }
    });
    const { result } = renderLoader(["", "fr-FR", "zh-CN"]);

    await waitFor(() =>
      expect(result.current.active).toMatchObject({
        locale: "en-US",
        messages: english,
      }),
    );
    expect(result.current.notice?.cause).toBeInstanceOf(Error);
    expect(platformStore.getState().locale).toBe("en-US");
    expect(getLocalePreferenceFromStorage("")).toBe("fr-FR");
  },
);

it("keeps startup retry available when the English dictionary also fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  let unavailable = true;
  setLocaleToStorage("fr-FR");
  mockRequests((url) => {
    if (
      unavailable &&
      (url.pathname === catalogPath || url.pathname.endsWith("/en-US.json"))
    ) {
      return new Response(null, { status: 503 });
    }
  });
  const { result } = renderLoader(["", "fr-FR", "zh-CN"]);
  await waitFor(() =>
    expect(result.current.startupError).toMatchObject({
      locale: "en-US",
      cause: expect.any(Error),
    }),
  );
  expect(result.current.active).toBeUndefined();
  expect(getLocalePreferenceFromStorage("")).toBe("fr-FR");

  unavailable = false;
  await act(async () => result.current.retry());
  expect(result.current.active).toMatchObject({
    locale: "fr-FR",
    messages: french,
  });
  expect(result.current.startupError).toBeUndefined();
});

it("replaces the active messages after a catalog refresh loads a new revision", async () => {
  let published = frenchPack;
  const pending = createDeferred<Response>();
  setLocaleToStorage("fr-FR");
  mockRequests((url) => {
    if (url.pathname === catalogPath)
      return Response.json(catalog([published]));
    if (url.searchParams.get("revision") === nextFrenchPack.revision) {
      return pending.promise;
    }
  });
  const { result } = renderLoader(["", "fr-FR", "zh-CN"]);
  await waitFor(() =>
    expect(result.current.active?.revision).toBe(frenchPack.revision),
  );
  const originalMessages = result.current.active?.messages;

  published = nextFrenchPack;
  act(() => {
    void result.current.refreshCatalog();
  });
  await waitFor(() =>
    expect(result.current.catalog?.packs).toEqual([nextFrenchPack]),
  );
  expect(result.current.active?.messages).toBe(originalMessages);

  const translated = { search: "Chercher" };
  await act(async () => pending.resolve(Response.json(translated)));
  expect(result.current.active).toMatchObject({
    locale: "fr-FR",
    revision: nextFrenchPack.revision,
    messages: translated,
  });
  expect(result.current.active?.messages).not.toBe(originalMessages);
  expect(getLocalePreferenceFromStorage("")).toBe("fr-FR");
});

it("releases the deleted locale even if a catalog request started before deletion returns late", async () => {
  // Use the same reset module instance as the hook to exercise its in-flight catalog.
  const { deleteLanguagePack, LANGUAGE_PACK_DELETED_EVENT } =
    await import("@zstack/zsphere-utils");
  const oldCatalog = createDeferred<Response>();
  let catalogReads = 0;
  let packs = [frenchPack, germanPack];
  setLocaleToStorage("fr-FR");
  mockRequests((url) => {
    if (url.pathname === `${catalogPath}/fr-FR`) {
      packs = [germanPack];
      return new Response(null, { status: 204 });
    }
    if (url.pathname === catalogPath) {
      return ++catalogReads === 2
        ? oldCatalog.promise
        : Response.json(catalog(packs));
    }
  });
  const { result } = renderLoader(["", "fr-FR", "zh-CN"]);
  await waitFor(() => expect(result.current.active?.locale).toBe("fr-FR"));

  const staleRefresh = result.current.refreshCatalog();
  await act(async () => {
    await deleteLanguagePack(frenchPack, "local-test-tab-session");
    window.dispatchEvent(new Event(LANGUAGE_PACK_DELETED_EVENT));
  });
  expect(result.current.active).toEqual({ locale: "en-US", messages: english });
  expect(platformStore.getState().locale).toBe("en-US");
  expect(getLocalePreferenceFromStorage("")).toBe("en-US");
  expect(result.current.catalog?.packs).toEqual([germanPack]);
  expect(catalogReads).toBe(3);

  await act(async () => {
    oldCatalog.resolve(Response.json(catalog()));
    await staleRefresh;
  });
  expect(result.current.catalog?.packs).toEqual([germanPack]);
  expect(result.current.active?.locale).toBe("en-US");
  expect(result.current.notice).toBeUndefined();
});

it("honors a pending language choice while its previous pack is removed", async () => {
  const pendingGerman = createDeferred<Response>();
  let packs = [frenchPack, germanPack];
  setLocaleToStorage("fr-FR");
  mockRequests((url) => {
    if (url.pathname === catalogPath) return Response.json(catalog(packs));
    if (url.pathname === `${catalogPath}/de-DE/messages`)
      return pendingGerman.promise;
  });
  const { result } = renderLoader(["", "fr-FR", "zh-CN"]);
  await waitFor(() => expect(result.current.active?.locale).toBe("fr-FR"));

  const selection = result.current.switchLocale("de-DE");
  packs = [germanPack];
  setLocaleToStorage("zh-CN");
  await act(async () => result.current.refreshCatalog());
  expect(result.current.active?.locale).toBe("en-US");
  expect(getLocalePreferenceFromStorage("")).toBe("zh-CN");

  await act(async () => {
    pendingGerman.resolve(Response.json(german));
    expect(await selection).toBe(true);
  });
  expect(result.current.active).toMatchObject({
    locale: "de-DE",
    messages: german,
  });
  expect(getLocalePreferenceFromStorage("")).toBe("de-DE");
});

it.each([
  { status: 409, code: "REVISION_CONFLICT" },
  { status: 404, code: "PACK_NOT_FOUND" },
])(
  "refreshes a stale catalog and retries the choice after HTTP $status",
  async ({ status, code }) => {
    const requestedVersions: Array<[string | null, string | null]> = [];
    const translated = { search: "Chercher" };
    const initial = catalog([frenchPack]);
    const latest = catalog([nextFrenchPack], nextTemplateRevision);
    let published = initial;
    mockRequests((url) => {
      if (url.pathname === catalogPath) return Response.json(published);
      if (url.pathname === `${catalogPath}/fr-FR/messages`) {
        const revision = url.searchParams.get("revision");
        requestedVersions.push([
          revision,
          url.searchParams.get("templateRevision"),
        ]);
        if (revision === frenchPack.revision) {
          published = latest;
          return Response.json({ code }, { status });
        }
        return Response.json(translated);
      }
    });
    const { result } = renderLoader(["en-US", "", "zh-CN"]);
    await waitFor(() => {
      expect(result.current.active?.locale).toBe("en-US");
      expect(result.current.catalog).toEqual(initial);
    });

    await act(async () => {
      expect(await result.current.switchLocale("fr-FR")).toBe(true);
    });
    expect(requestedVersions).toEqual([
      [frenchPack.revision, templateRevision],
      [nextFrenchPack.revision, nextTemplateRevision],
    ]);
    expect(
      fetchMock.mock.calls.filter(([url]) => url === catalogPath),
    ).toHaveLength(2);
    expect(result.current.catalog).toEqual(latest);
    expect(result.current.active).toMatchObject({
      locale: "fr-FR",
      revision: nextFrenchPack.revision,
      templateRevision: nextTemplateRevision,
      messages: translated,
    });
  },
);

it("retains the later choice when an earlier language request arrives late", async () => {
  const pendingFrench = createDeferred<Response>();
  const pendingGerman = createDeferred<Response>();
  mockRequests((url) => {
    if (url.pathname === `${catalogPath}/fr-FR/messages`) {
      return pendingFrench.promise;
    }
    if (url.pathname === `${catalogPath}/de-DE/messages`) {
      return pendingGerman.promise;
    }
  });
  const { result } = renderLoader(["en-US", "", "zh-CN"]);
  await waitFor(() => {
    expect(result.current.active?.locale).toBe("en-US");
    expect(result.current.catalog?.packs).toEqual([frenchPack, germanPack]);
  });

  const selectFrench = result.current.switchLocale("fr-FR");
  const selectGerman = result.current.switchLocale("de-DE");
  expect(result.current.active?.messages).toEqual(english);
  expect(getLocalePreferenceFromStorage("")).toBe("en-US");

  await act(async () => {
    pendingGerman.resolve(Response.json(german));
    expect(await selectGerman).toBe(true);
  });
  await act(async () => {
    pendingFrench.resolve(Response.json(french));
    expect(await selectFrench).toBe(false);
  });
  expect(result.current.active).toMatchObject({
    locale: "de-DE",
    messages: german,
  });
  expect(platformStore.getState().locale).toBe("de-DE");
  expect(getLocalePreferenceFromStorage("")).toBe("de-DE");
});

it("keeps the active language and preference when the new choice fails", async () => {
  mockRequests((url) => {
    if (url.pathname === `${catalogPath}/de-DE/messages`) {
      return Response.json({ code: "PACK_UNAVAILABLE" }, { status: 503 });
    }
  });
  const { result } = renderLoader(["fr-FR", "", "zh-CN"]);
  await waitFor(() => expect(result.current.active?.locale).toBe("fr-FR"));

  await act(async () => {
    await expect(result.current.switchLocale("de-DE")).rejects.toMatchObject({
      status: 503,
    });
  });
  expect(result.current.active).toMatchObject({
    locale: "fr-FR",
    messages: french,
  });
  expect(platformStore.getState().locale).toBe("fr-FR");
  expect(getLocalePreferenceFromStorage("")).toBe("fr-FR");
});
