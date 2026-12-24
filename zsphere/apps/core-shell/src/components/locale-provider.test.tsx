import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { DropdownItem } from "@zstack/design";
import { getMenuList, getMenuTree, getSubMenu } from "@zstack/zsphere-config";
import type * as StoreModule from "@zstack/zsphere-platform-store";
import type { IMenu } from "@zstack/zsphere-types";
import {
  getLocaleFromStorage,
  getLocalePreferenceFromStorage,
} from "@zstack/zsphere-utils";
import React, { type PropsWithChildren } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import useSearchMenu from "../layouts/header/hooks/use-search-menu";
import type Toggle from "../layouts/header/user/components/toggle-language";
import { createDeferred } from "../utils/deferred.test-helper";
import { getZsvLocaleFromSearch } from "../utils/locale-mode";
import type * as LocaleModule from "../utils/locale-messages";
import type { LocaleProvider as Provider } from "./locale-provider";

const mocks = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock("@apollo/client", () => ({ gql: vi.fn(), useQuery: () => ({}) }));
vi.mock("@zstack/zsphere-hooks", () => ({ useActionSubscribe: vi.fn() }));
vi.mock("@zstack/design", () => ({
  toast: mocks.toast,
  Divider: () => null,
  Dropdown: ({
    children,
    items,
    onOpenChange,
    onSelect,
  }: {
    children: React.ReactElement<React.ButtonHTMLAttributes<HTMLButtonElement>>;
    items: DropdownItem[];
    onOpenChange?: (open: boolean) => void;
    onSelect: (item: DropdownItem) => void;
  }) => {
    const [open, setOpen] = React.useState(false);
    const changeOpen = (next: boolean) => {
      setOpen(next);
      onOpenChange?.(next);
    };
    return (
      <>
        {React.cloneElement(children, {
          "aria-label": "Language choices",
          "aria-expanded": open,
          onClick: () => changeOpen(!open),
        })}
        {open && (
          <div role="menu">
            {items.map((item) => (
              <button
                type="button"
                role="menuitem"
                key={item.key}
                disabled={item.disabled}
                onClick={() => {
                  onSelect(item);
                  changeOpen(false);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </>
    );
  },
  Button: ({
    children,
    onClick,
  }: PropsWithChildren<{ onClick: () => void }>) => (
    <button onClick={onClick}>{children}</button>
  ),
}));
vi.mock("@zstack/icon", () => ({
  Icon: () => null,
  IconSystemTranslation: () => null,
}));

let LocaleProvider: typeof Provider;
let ToggleLanguage: typeof Toggle;
let store: typeof StoreModule;
let service: typeof LocaleModule;
const fetchMock = vi.fn<typeof fetch>();
const fetchRoutes = new Map<
  string,
  (url: URL) => Response | Promise<Response>
>();
const renders: string[] = [];

function Business() {
  const intl = useIntl();
  const label = intl.formatMessage({ id: "search", defaultMessage: "Search" });
  renders.push(`${intl.locale}:${label}`);
  return (
    <>
      <h1>{label}</h1>
      <ToggleLanguage type="simple" />
    </>
  );
}
function Application({ children }: PropsWithChildren) {
  const [candidates] = React.useState(
    () =>
      [
        getZsvLocaleFromSearch(),
        getLocalePreferenceFromStorage(""),
        store.platformStore.getState().locale,
      ] as const,
  );
  return (
    <LocaleProvider candidates={candidates}>
      <Business />
      {children}
    </LocaleProvider>
  );
}

function MenuAndMessages() {
  const intl = useIntl();
  const { searchMenu } = useSearchMenu();
  const [keyword, setKeyword] = React.useState("Langues personnalisées");
  const dashboard = getSubMenu(
    getMenuTree("root", intl),
    "virtualization.dashboard",
  );
  const result: IMenu | undefined = searchMenu(keyword)
    .map((nodes: IMenu[]) => nodes[nodes.length - 1])
    .find(({ key }: IMenu) => key === "virtualization.language.pack");
  return (
    <>
      <a aria-label="Dashboard link" href={dashboard?.path}>
        {dashboard?.name}
      </a>
      <input
        aria-label="Menu search"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
      />
      <a aria-label="Language pack result" href={result?.path}>
        {result?.name}
      </a>
      <output aria-label="English count">
        {intl.formatMessage({ id: "english-count" }, { count: 0 })}
      </output>
      <output aria-label="French count">
        {intl.$t({ id: "french-count" }, { count: 0 })}
      </output>
      <output aria-label="Rich English">
        {intl.formatMessage(
          { id: "english-rich" },
          {
            strong: (chunks: React.ReactNode[]) => (
              <strong key="strong">{chunks}</strong>
            ),
          },
        )}
      </output>
      <output aria-label="Customer-only rich text">
        <FormattedMessage
          id="customer-rich"
          values={{
            strong: (chunks: React.ReactNode[]) => <strong>{chunks}</strong>,
          }}
        />
      </output>
      <output aria-label="Optional label">
        {intl.$t({ id: "optional-label", defaultMessage: "Default label" })}
      </output>
      <output aria-label="Resolved dashboard message">
        {String(intl.messages["virtualization.dashboard"])}
      </output>
    </>
  );
}

function openLanguageChoices() {
  fireEvent.click(screen.getByRole("button", { name: "Language choices" }));
}

function chooseLanguage(name: string) {
  openLanguageChoices();
  fireEvent.click(screen.getByRole("menuitem", { name }));
}

function requestUrl(input: Parameters<typeof fetch>[0]): URL {
  const url =
    typeof input === "string" || input instanceof URL ? input : input.url;
  return new URL(url, window.location.origin);
}

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/");
  localStorage.clear();
  renders.length = 0;
  fetchRoutes.clear();
  fetchRoutes.set(englishPath, () => Response.json(english));
  fetchRoutes.set(chinesePath, () => Response.json(chinese));
  fetchRoutes.set(catalogPath, () => catalogResponse());
  vi.stubGlobal(
    "fetch",
    fetchMock.mockImplementation(async (input) => {
      const url = requestUrl(input);
      const route = fetchRoutes.get(url.pathname);
      if (!route) throw new Error(`Unexpected locale request: ${url}`);
      return route(url);
    }),
  );
  vi.stubGlobal(
    "requestIdleCallback",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelIdleCallback", vi.fn());
  vi.stubGlobal("__ZSV_LOCALE_BOOTSTRAP_MESSAGES__", {
    "en-US": {
      "error.boundary.title": "Something went wrong",
      "error.module.loading.description":
        "Module loading failed, please try again later",
      "error.boundary.reload": "Reload",
    },
  });
  // Reset module caches together so the provider and controls share one cold cache/store.
  store = await import("@zstack/zsphere-platform-store");
  service = await import("../utils/locale-messages");
  LocaleProvider = (await import("./locale-provider")).LocaleProvider;
  ToggleLanguage = (
    await import("../layouts/header/user/components/toggle-language")
  ).default;
  store.platformStore.setState({ locale: "en-US" });
  localStorage.setItem("locale", JSON.stringify("en-US"));
  localStorage.setItem("umi_locale", "en-US");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const english = {
  search: "Search",
  "toggle.language": "Switch Language",
  "error.module.loading.description": "Could not load language",
};
const chinese = { search: "搜索", "toggle.language": "切换语言" };

const englishPath = "/i18n/zstack/zsv/locale/en-US.json";
const chinesePath = "/i18n/zstack/zsv/locale/zh-CN.json";
const catalogPath = "/api/zsv/language-packs";
const templateRevision = "a".repeat(64);
const french = { locale: "fr-FR", label: "Français" };

function catalogResponse(frenchRevision?: string): Response {
  return Response.json({
    enabled: true,
    templateRevision,
    suggestedLocales: [{ locale: "de-DE", label: "Deutsch" }, french],
    packs: frenchRevision
      ? [
          {
            ...french,
            revision: frenchRevision,
            sourceTemplateRevision: templateRevision,
          },
        ]
      : [],
  });
}

function fillStorageQuota() {
  // jsdom counts UTF-16 code units, including key lengths, up to 5,000,000.
  const paddingKey = "quota-padding";
  let used = 0;
  for (const key of Object.keys(localStorage)) {
    used += key.length + (localStorage.getItem(key)?.length ?? 0);
  }
  localStorage.setItem(
    paddingKey,
    "x".repeat(5_000_000 - paddingKey.length - used),
  );
  expect(() => localStorage.setItem("quota-overflow", "x")).toThrow(/quota/i);
}

it("never mounts Chinese fallback content while English is pending on a cold refresh", async () => {
  const pending = createDeferred<Response>();
  fetchRoutes.set(englishPath, () => pending.promise);
  render(<Application />);
  expect(screen.queryByRole("heading")).toBeNull();
  expect(renders).toEqual([]);
  await act(async () => pending.resolve(Response.json(english)));
  expect(screen.getByRole("heading").textContent).toBe("Search");
  expect(renders.every((value) => value === "en-US:Search")).toBe(true);
});

it("starts with a saved customer language and refreshes its translation when the language menu opens", async () => {
  const initialRevision = "10000000-0000-4000-8000-000000000001";
  const updatedRevision = "10000000-0000-4000-8000-000000000002";
  const pendingCatalog = createDeferred<Response>();
  const template = {
    ...Object.fromEntries(
      getMenuList().flatMap(({ i18nKey, name }) =>
        i18nKey ? [[i18nKey, name]] : [],
      ),
    ),
    ...english,
    "english-count": "{count, plural, one {# item} other {# items}}",
    "french-count": "{count, plural, one {# item} other {# items}}",
    "english-rich": "<strong>English fallback</strong>",
    "optional-label": "English label",
  };
  const frenchPlural = "{count, plural, one {# élément} other {# éléments}}";
  const pendingUpdate = createDeferred<Response>();
  let catalog = pendingCatalog.promise;
  fetchRoutes.set(catalogPath, () => catalog);
  fetchRoutes.set(`${catalogPath}/template`, () =>
    Response.json(template, {
      headers: { "x-zsv-template-revision": templateRevision },
    }),
  );
  fetchRoutes.set(`${catalogPath}/fr-FR/messages`, (url) => {
    switch (url.searchParams.get("revision")) {
      case initialRevision:
        return Response.json({
          search: "Chercher",
          "virtualization.dashboard": "Tableau de bord",
          "menu.languagePack": "Langues personnalisées",
          "french-count": frenchPlural,
          "customer-rich": "<strong>Texte français</strong>",
          "optional-label": "",
        });
      case updatedRevision:
        return pendingUpdate.promise;
      default:
        throw new Error(`Unexpected French message revision: ${url}`);
    }
  });
  localStorage.setItem("locale", '"fr-FR"');
  localStorage.setItem("umi_locale", "en-US");

  render(
    <Application>
      <MenuAndMessages />
    </Application>,
  );
  expect(screen.queryByRole("heading")).toBeNull();
  expect(renders).toEqual([]);
  expect(getLocalePreferenceFromStorage("")).toBe("fr-FR");
  expect(getLocaleFromStorage()).toBe("en-US");

  await act(async () =>
    pendingCatalog.resolve(catalogResponse(initialRevision)),
  );
  expect(screen.getByRole("heading", { name: "Chercher" })).toBeTruthy();
  expect(renders[0]).toBe("en-US:Chercher");
  expect(screen.getByLabelText("English count").textContent).toBe("0 items");
  expect(screen.getByLabelText("French count").textContent).toBe("0 élément");
  expect(
    screen.getByLabelText("Rich English").querySelector("strong")?.textContent,
  ).toBe("English fallback");
  expect(
    screen.getByLabelText("Customer-only rich text").querySelector("strong")
      ?.textContent,
  ).toBe("Texte français");
  expect(screen.getByLabelText("Optional label").textContent).toBe("");
  expect(screen.getByLabelText("Resolved dashboard message").textContent).toBe(
    "Tableau de bord",
  );
  const dashboard = screen.getByRole("link", { name: "Dashboard link" });
  expect(dashboard.textContent).toBe("Tableau de bord");
  expect(dashboard.getAttribute("href")).toBe("/virtualization-dashboard");
  const packResult = screen.getByRole("link", { name: "Language pack result" });
  expect(packResult.textContent).toBe("Langues personnalisées");
  expect(packResult.getAttribute("href")).toBe(
    "/virtualization-administration/language-pack",
  );

  catalog = Promise.resolve(catalogResponse(updatedRevision));
  await act(async () => openLanguageChoices());
  expect(screen.getByRole("menuitem", { name: "Français" })).toBeTruthy();
  expect(screen.queryByRole("menuitem", { name: "Deutsch" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Chercher" })).toBeTruthy();

  await act(async () =>
    pendingUpdate.resolve(
      Response.json({
        search: "Rechercher",
        "virtualization.dashboard": "Accueil",
        "menu.languagePack": "Packs de langue",
        "french-count": frenchPlural,
        "customer-rich": "<strong>Texte français</strong>",
        "optional-label": "",
      }),
    ),
  );
  expect(screen.getByRole("heading", { name: "Rechercher" })).toBeTruthy();
  expect(renders.at(-1)).toBe("en-US:Rechercher");
  expect(screen.getByRole("link", { name: "Dashboard link" }).textContent).toBe(
    "Accueil",
  );
  expect(
    screen.queryByRole("link", { name: "Language pack result" }),
  ).toBeNull();
  fireEvent.change(screen.getByRole("textbox", { name: "Menu search" }), {
    target: { value: "Packs de langue" },
  });
  const translatedResult = screen.getByRole("link", {
    name: "Language pack result",
  });
  expect(translatedResult.getAttribute("href")).toBe(
    "/virtualization-administration/language-pack",
  );
  expect(translatedResult.textContent).toBe("Packs de langue");
  expect(localStorage.getItem("locale")).toBe('"fr-FR"');
  expect(localStorage.getItem("umi_locale")).toBe("en-US");
  await act(async () => store.platformStore.getState().setI18nDebugMode(true));
  expect(screen.getByLabelText("English count").textContent).toBe(
    "[english-count]",
  );
  expect(screen.getByRole("link", { name: "Dashboard link" }).textContent).toBe(
    "[virtualization.dashboard]",
  );
  expect(screen.getByLabelText("Optional label").textContent).toBe(
    "[optional-label]",
  );
  await act(async () => store.platformStore.getState().setI18nDebugMode(false));
});

it("keeps the mounted form draft when switching to and from a customer language", async () => {
  const revision = "10000000-0000-4000-8000-000000000001";
  fetchRoutes.set(catalogPath, () => catalogResponse(revision));
  fetchRoutes.set(`${catalogPath}/template`, () =>
    Response.json(english, {
      headers: { "x-zsv-template-revision": templateRevision },
    }),
  );
  fetchRoutes.set(`${catalogPath}/fr-FR/messages`, () =>
    Response.json({ search: "Chercher" }),
  );

  function DraftForm() {
    const [draft, setDraft] = React.useState("");
    return (
      <form>
        <input
          aria-label="Draft"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      </form>
    );
  }

  render(
    <Application>
      <DraftForm />
    </Application>,
  );
  await screen.findByRole("heading", { name: "Search" });
  const input = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Draft",
  });
  fireEvent.change(input, { target: { value: "Draft from English" } });

  openLanguageChoices();
  fireEvent.click(await screen.findByRole("menuitem", { name: "Français" }));
  await screen.findByRole("heading", { name: "Chercher" });
  expect(renders.at(-1)).toBe("en-US:Chercher");
  expect(screen.getByRole("textbox", { name: "Draft" })).toBe(input);
  expect(input.value).toBe("Draft from English");

  fireEvent.change(input, { target: { value: "Draft revised in French" } });
  chooseLanguage("简体中文");
  await screen.findByRole("heading", { name: "搜索" });
  expect(renders.at(-1)).toBe("zh-CN:搜索");
  expect(screen.getByRole("textbox", { name: "Draft" })).toBe(input);
  expect(input.value).toBe("Draft revised in French");
});

it("keeps the existing page and selection until the target dictionary is ready", async () => {
  const pending = createDeferred<Response>();
  fetchRoutes.set(chinesePath, () => pending.promise);
  await service.loadLocaleMessages("en-US");
  render(<Application />);
  await screen.findByRole("heading", { name: "Search" });
  chooseLanguage("简体中文");
  expect(screen.getByRole("heading").textContent).toBe("Search");
  expect(localStorage.getItem("umi_locale")).toBe("en-US");
  expect(localStorage.getItem("locale")).toBe('"en-US"');
  await act(async () => pending.resolve(Response.json(chinese)));
  expect(screen.getByRole("heading").textContent).toBe("搜索");
  expect(localStorage.getItem("umi_locale")).toBe("zh-CN");
  expect(JSON.parse(localStorage.getItem("locale")!)).toBe("zh-CN");
  expect(localStorage.getItem("LOCALE")).toBe("zh");
  expect(renders).not.toContain("zh-CN:Search");
  expect(renders).not.toContain("en-US:搜索");
});

it("remembers a synthetic language choice after an initial URL language override", async () => {
  const locale = "team_ja";
  const label = "チーム日本語";
  const revision = "10000000-0000-4000-8000-000000000001";
  window.history.replaceState(null, "", "/?lang=zh-CN&from=console#login");
  fetchRoutes.set(catalogPath, () =>
    Response.json({
      enabled: true,
      templateRevision,
      suggestedLocales: [],
      packs: [
        { locale, label, revision, sourceTemplateRevision: templateRevision },
      ],
    }),
  );
  fetchRoutes.set(`${catalogPath}/template`, () =>
    Response.json(english, {
      headers: { "X-ZSV-Template-Revision": templateRevision },
    }),
  );
  fetchRoutes.set(`${catalogPath}/${locale}/messages`, () =>
    Response.json({ search: "検索" }),
  );

  const page = render(<Application />);
  await screen.findByRole("heading", { name: "搜索" });
  openLanguageChoices();
  fireEvent.click(await screen.findByRole("menuitem", { name: label }));
  await screen.findByRole("heading", { name: "検索" });
  expect(renders.at(-1)).toBe("en-US:検索");
  expect(getLocalePreferenceFromStorage()).toBe(locale);
  expect(localStorage.getItem("umi_locale")).toBe("en-US");
  expect(window.location.search).toBe("?from=console");
  expect(window.location.hash).toBe("#login");

  page.unmount();
  store.platformStore.setState({ locale: "zh-CN" });
  render(<Application />);
  await screen.findByRole("heading", { name: "検索" });
  expect(
    screen.getByRole("button", { name: "Language choices" }).textContent,
  ).toContain(label);
  openLanguageChoices();
  expect(
    screen
      .getByRole("menuitem", { name: label })
      .querySelector("[aria-current]")
      ?.getAttribute("aria-current"),
  ).toBe("true");
});

it("restores the selected language when only the legacy key can be updated at quota", async () => {
  localStorage.clear();
  localStorage.setItem("umi_locale", "en-US");
  fillStorageQuota();

  const page = render(<Application />);
  await screen.findByRole("heading", { name: "Search" });
  chooseLanguage("简体中文");
  await screen.findByRole("heading", { name: "搜索" });
  page.unmount();

  store.platformStore.setState({ locale: "en-US" });
  render(<Application />);
  await screen.findByRole("heading", { name: "搜索" });
  expect(localStorage.getItem("locale")).toBeNull();
  expect(localStorage.getItem("umi_locale")).toBe("zh-CN");
});

it.each([
  { format: "plain text", savedEnglish: "en-US", savedChinese: "zh-CN" },
  { format: "JSON", savedEnglish: '"en-US"', savedChinese: '"zh-CN"' },
])(
  "restores both language choices with a $format locale key at quota",
  async ({ savedEnglish, savedChinese }) => {
    localStorage.clear();
    localStorage.setItem("locale", savedEnglish);
    localStorage.setItem("umi_locale", "en-US");
    fillStorageQuota();

    let page = render(<Application />);
    let previous = "en-US";
    await screen.findByRole("heading", { name: "Search" });

    for (const [choice, heading, saved, locale] of [
      ["简体中文", "搜索", savedChinese, "zh-CN"],
      ["English", "Search", savedEnglish, "en-US"],
    ]) {
      chooseLanguage(choice);
      await screen.findByRole("heading", { name: heading });
      page.unmount();

      store.platformStore.setState({ locale: previous });
      page = render(<Application />);
      await screen.findByRole("heading", { name: heading });
      expect(localStorage.getItem("locale")).toBe(saved);
      previous = locale;
    }
  },
);

it("keeps a new language choice when a stale tab saves search history", async () => {
  store.platformStore.setState({ locale: "zh-CN" });
  localStorage.setItem("locale", JSON.stringify("zh-CN"));
  localStorage.setItem("umi_locale", "zh-CN");
  // Another tab shares localStorage, but maintains its own in-memory store.
  vi.resetModules();
  const { platformStore: staleTab } =
    await import("@zstack/zsphere-platform-store");
  render(<Application />);
  await screen.findByRole("heading", { name: "搜索" });
  chooseLanguage("English");
  await screen.findByRole("heading", { name: "Search" });
  expect(localStorage.getItem("locale")).toBe('"en-US"');

  const history = { admin: { menu: ["许可证"] } };
  staleTab.getState().setSearchHistory(history);
  expect(localStorage.getItem("searchHistory")).toBe(JSON.stringify(history));
  expect(localStorage.getItem("locale")).toBe('"en-US"');
  expect(localStorage.getItem("umi_locale")).toBe("en-US");
});

it("honors selecting the current language while an older switch is pending", async () => {
  const pending = createDeferred<Response>();
  fetchRoutes.set(chinesePath, () => pending.promise);
  render(<Application />);
  await screen.findByRole("heading", { name: "Search" });
  chooseLanguage("简体中文");
  chooseLanguage("English");
  await act(async () => pending.resolve(Response.json(chinese)));
  expect(screen.getByRole("heading").textContent).toBe("Search");
  expect(localStorage.getItem("umi_locale")).toBe("en-US");
  expect(localStorage.getItem("LOCALE")).toBe("en");
});

it("keeps the current page and language when switching fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchRoutes.set(chinesePath, () => Promise.reject(new Error("offline")));
  render(<Application />);
  await screen.findByRole("heading", { name: "Search" });
  chooseLanguage("简体中文");
  await waitFor(() =>
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Could not load language" }),
    ),
  );
  expect(screen.getByRole("heading").textContent).toBe("Search");
  expect(localStorage.getItem("umi_locale")).toBe("en-US");
  expect(localStorage.getItem("locale")).toBe('"en-US"');
  expect(localStorage.getItem("LOCALE")).toBe("en");
});

it("uses the preloaded dictionary without a second network request", async () => {
  await service.loadLocaleMessages("en-US");
  service.preloadOtherLocales("en-US");
  await service.loadLocaleMessages("zh-CN");
  render(<Application />);
  await screen.findByRole("heading", { name: "Search" });
  chooseLanguage("简体中文");
  await screen.findByRole("heading", { name: "搜索" });
  expect(
    fetchMock.mock.calls.filter(
      ([input]) => requestUrl(input).pathname === chinesePath,
    ),
  ).toHaveLength(1);
});

it("shows a localized startup failure and can retry without rendering fallback business content", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchRoutes.set(
    englishPath,
    () => new Response("private upstream details", { status: 503 }),
  );
  render(<Application />);
  const retry = await screen.findByRole("button", { name: "Reload" });
  expect(screen.getByRole("alert").textContent).toContain(
    "Module loading failed",
  );
  expect(screen.queryByText("private upstream details")).toBeNull();
  expect(renders).toEqual([]);
  fetchRoutes.set(englishPath, () => Response.json(english));
  await act(async () => fireEvent.click(retry));
  expect(screen.getByRole("heading").textContent).toBe("Search");
});
