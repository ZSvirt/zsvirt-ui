import {
  getLanguagePackCatalog,
  getLanguagePackOverrides,
  type PublishedLanguagePack,
} from "@zstack/zsphere-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createDeferred } from "./deferred.test-helper";
import type * as LocaleService from "./locale-messages";

let service: typeof LocaleService;
const fetchMock = vi.fn<typeof fetch>();
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("__ZSV_ENGLISH_ONLY__", false);
  vi.stubGlobal("fetch", fetchMock.mockReset());
  // Exercise a cold module cache, including build-time locale flags.
  service = await import("./locale-messages");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("shares a pending preload with a click and caches only its successful dictionary", async () => {
  const deferred = createDeferred<Response>();
  fetchMock.mockReturnValue(deferred.promise);
  service.preloadOtherLocales("zh-CN");
  const selected = service.loadLocaleMessages("en-US");
  expect(service.getCachedLocaleMessages("en-US")).toBeUndefined();
  deferred.resolve(Response.json({ search: "Search" }));
  expect(await selected).toEqual({ search: "Search" });
  expect(await service.loadLocaleMessages("en-US")).toEqual({
    search: "Search",
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][1]?.priority).toBe("low");
});

it.each([
  () => new Response("unavailable", { status: 503 }),
  () => new Response("<html>login</html>"),
  () => Response.json({}),
  () => Response.json([]),
  () => Response.json({ search: 42 }),
])("rejects unusable responses and permits a later retry", async (response) => {
  fetchMock.mockResolvedValueOnce(response());
  await expect(service.loadLocaleMessages("en-US")).rejects.toMatchObject({
    message: "Failed to load locale en-US",
    cause: expect.any(Error),
  });
  expect(service.getCachedLocaleMessages("en-US")).toBeUndefined();
  fetchMock.mockResolvedValueOnce(Response.json({ search: "Search" }));
  expect(await service.loadLocaleMessages("en-US")).toEqual({
    search: "Search",
  });
});

it("keeps the current dictionary when background preloading fails", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  fetchMock.mockResolvedValueOnce(Response.json({ search: "搜索" }));
  await service.loadLocaleMessages("zh-CN");
  fetchMock.mockRejectedValueOnce(new Error("offline"));
  service.preloadOtherLocales("zh-CN");
  await expect(service.loadLocaleMessages("en-US")).rejects.toThrow("en-US");
  expect(service.getCachedLocaleMessages("zh-CN")).toEqual({ search: "搜索" });
});

it("requests only English in an English-only build", async () => {
  vi.resetModules();
  vi.stubGlobal("__ZSV_ENGLISH_ONLY__", true);
  service = await import("./locale-messages");
  fetchMock.mockResolvedValueOnce(Response.json({ search: "Search" }));
  await service.loadLocaleMessages("zh-CN");
  service.preloadOtherLocales("en-US");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe("/i18n/zstack/zsv/locale/en-US.json");
});

it("does not construct a URL from an unsupported locale", async () => {
  await expect(service.loadLocaleMessages("../../private")).rejects.toThrow(
    "Unsupported locale",
  );
  expect(fetchMock).not.toHaveBeenCalled();
});

it("aborts a stalled request and releases it for manual retry", async () => {
  vi.useFakeTimers();
  fetchMock.mockImplementationOnce((_url, init) => {
    const deferred = createDeferred<Response>();
    init?.signal?.addEventListener("abort", () =>
      deferred.reject(new DOMException("Aborted", "AbortError")),
    );
    return deferred.promise;
  });
  const failure = expect(service.loadLocaleMessages("en-US")).rejects.toThrow(
    "en-US",
  );
  await vi.advanceTimersByTimeAsync(30_000);
  await failure;
  fetchMock.mockResolvedValueOnce(Response.json({ search: "Search" }));
  expect(await service.loadLocaleMessages("en-US")).toEqual({
    search: "Search",
  });
});

const packsPath = "/api/zsv/language-packs";
const firstRevision = "a".repeat(64);
const nextRevision = "b".repeat(64);
const frenchPack: PublishedLanguagePack = {
  locale: "fr-FR",
  label: "Français",
  revision: "00000000-0000-4000-8000-000000000001",
  sourceTemplateRevision: firstRevision,
};
const germanPack: PublishedLanguagePack = {
  locale: "de-DE",
  label: "Deutsch",
  revision: "00000000-0000-4000-8000-000000000002",
  sourceTemplateRevision: firstRevision,
};

it.each([
  { load: getLanguagePackCatalog, timeout: 5_000 },
  {
    load: () => getLanguagePackOverrides(frenchPack, firstRevision),
    timeout: 30_000,
  },
])(
  "aborts a stalled language pack response body at $timeout ms",
  async ({ load, timeout }) => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const body = createDeferred<unknown>();
    const response = new Response();
    vi.spyOn(response, "json").mockReturnValue(body.promise);
    fetchMock.mockImplementationOnce(async (_url, options) => {
      signal = options?.signal ?? undefined;
      signal?.addEventListener("abort", () =>
        body.reject(new DOMException("Aborted", "AbortError")),
      );
      return response;
    });
    const failure = expect(load()).rejects.toMatchObject({
      name: "AbortError",
    });
    await vi.advanceTimersByTimeAsync(timeout - 1);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await failure;
  },
);

function templateResponse(revision: string, search = "Search") {
  return Response.json(
    { search },
    {
      headers: { "X-ZSV-Template-Revision": revision },
    },
  );
}

it.each([
  { name: "missing", response: () => Response.json({ search: "Stale" }) },
  {
    name: "mismatched",
    response: () => templateResponse(nextRevision, "Stale"),
  },
])(
  "rejects a $name template revision header and can retry",
  async ({ response }) => {
    const template = vi.fn(response);
    fetchMock.mockImplementation(async (request) => {
      const url = new URL(String(request), "http://localhost");
      if (url.pathname === `${packsPath}/template`) return template();
      if (url.pathname === `${packsPath}/fr-FR/messages`)
        return Response.json({});
      throw new Error(`Unexpected request: ${url}`);
    });

    await expect(
      service.loadPublishedLocaleMessages(frenchPack, firstRevision),
    ).rejects.toThrow("Unexpected English template revision");

    template.mockImplementation(() => templateResponse(firstRevision));
    await expect(
      service.loadPublishedLocaleMessages(frenchPack, firstRevision),
    ).resolves.toEqual({
      englishMessages: { search: "Search" },
      overrides: {},
    });
    expect(template).toHaveBeenCalledTimes(2);
  },
);

it("loads the template and overrides in parallel and shares only matching pending requests", async () => {
  const template = createDeferred<Response>();
  const french = createDeferred<Response>();
  const german = createDeferred<Response>();
  fetchMock.mockImplementation(async (request) => {
    const url = new URL(String(request), "http://localhost");
    switch (url.pathname) {
      case `${packsPath}/template`:
        return template.promise;
      case `${packsPath}/fr-FR/messages`:
        return french.promise;
      case `${packsPath}/de-DE/messages`:
        return german.promise;
      default:
        throw new Error(`Unexpected request: ${url}`);
    }
  });

  const firstFrench = service.loadPublishedLocaleMessages(
    frenchPack,
    firstRevision,
  );
  const secondFrench = service.loadPublishedLocaleMessages(
    frenchPack,
    firstRevision,
  );
  const selectedGerman = service.loadPublishedLocaleMessages(
    germanPack,
    firstRevision,
  );
  expect(fetchMock.mock.calls.map(([url]) => String(url)).sort()).toEqual([
    `${packsPath}/de-DE/messages?revision=${germanPack.revision}&templateRevision=${firstRevision}`,
    `${packsPath}/fr-FR/messages?revision=${frenchPack.revision}&templateRevision=${firstRevision}`,
    `${packsPath}/template?revision=${firstRevision}`,
  ]);

  template.resolve(templateResponse(firstRevision));
  french.resolve(Response.json({ search: "Rechercher" }));
  german.resolve(Response.json({ search: "Suchen" }));
  const results = await Promise.all([
    firstFrench,
    secondFrench,
    selectedGerman,
  ]);
  expect(results).toEqual([
    {
      englishMessages: { search: "Search" },
      overrides: { search: "Rechercher" },
    },
    {
      englishMessages: { search: "Search" },
      overrides: { search: "Rechercher" },
    },
    { englishMessages: { search: "Search" }, overrides: { search: "Suchen" } },
  ]);
});

it("keeps the current English template cached when an older request arrives late", async () => {
  const olderTemplate = createDeferred<Response>();
  const currentTemplate = createDeferred<Response>();
  const templateRequests: Array<string | null> = [];
  fetchMock.mockImplementation(async (request) => {
    const url = new URL(String(request), "http://localhost");
    if (url.pathname === `${packsPath}/template`) {
      const revision = url.searchParams.get("revision");
      templateRequests.push(revision);
      return revision === firstRevision
        ? olderTemplate.promise
        : currentTemplate.promise;
    }
    if (url.pathname.endsWith("/messages")) return Response.json({});
    throw new Error(`Unexpected request: ${url}`);
  });

  const older = service.loadPublishedLocaleMessages(frenchPack, firstRevision);
  const current = service.loadPublishedLocaleMessages(frenchPack, nextRevision);
  currentTemplate.resolve(templateResponse(nextRevision, "Find"));
  expect((await current).englishMessages).toEqual({ search: "Find" });
  olderTemplate.resolve(templateResponse(firstRevision));
  expect((await older).englishMessages).toEqual({ search: "Search" });

  const subsequent = await service.loadPublishedLocaleMessages(
    germanPack,
    nextRevision,
  );
  expect(subsequent.englishMessages).toEqual({ search: "Find" });
  expect(templateRequests).toEqual([firstRevision, nextRevision]);
});
