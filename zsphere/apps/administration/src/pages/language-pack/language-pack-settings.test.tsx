/// <reference types="vitest/jsdom" />

import { Blob as NodeBlob } from "node:buffer";

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  type BoundFunctions,
  type queries,
} from "@testing-library/react";
import { OverlayProvider } from "@zstack/design";
import type * as Design from "@zstack/design";
import enUS from "@zstack/i18n/zstack/zsv/locale/en-US.json";
import {
  endTabSession,
  platformStore,
  startTabSession,
} from "@zstack/zsphere-platform-store";
import { Identity } from "@zstack/zsphere-types";
import type * as React from "react";
import { IntlProvider } from "react-intl";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LanguagePackPage from ".";

vi.mock("@zstack/design", async (importOriginal) => {
  const { forwardRef } = await vi.importActual<typeof React>("react");
  const design = await importOriginal<typeof Design>();
  return {
    ...design,
    Select: forwardRef<
      HTMLSelectElement,
      React.ComponentProps<typeof design.Select> & { id?: string }
    >(({ id, disabled, options, value, placeholder, onValueChange }, ref) => (
      <select
        ref={ref}
        id={id}
        disabled={disabled}
        value={value}
        onChange={(event) => onValueChange?.(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    )),
  };
});

const api = "/api/zsv/language-packs";
const template = "a".repeat(64);
const updatedTemplate = "b".repeat(64);
const french = { locale: "fr-FR", label: "Français" };
const german = { locale: "de-DE", label: "Deutsch" };
const originalPack = {
  ...french,
  revision: "1378c5fb-877d-48f3-9c67-83c21d20d8aa",
  sourceTemplateRevision: template,
};
const newPack = {
  ...originalPack,
  revision: "f528ce0f-e149-4ed4-b36f-3cbae1e3bc22",
};
const sessionId = "local-test-tab-session";
const defaultAdminUuid = "36c27e8ff05c4780bf6d2fa65700f22e";
const fetchMock =
  vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();

function catalogResponse(
  packs: (typeof originalPack)[] = [],
  templateRevision = template,
) {
  return Response.json({
    enabled: true,
    suggestedLocales: [german, french],
    packs,
    templateRevision,
  });
}

function mount() {
  return render(
    <IntlProvider locale="en-US" messages={enUS}>
      <OverlayProvider>
        <MemoryRouter initialEntries={["/language-pack"]}>
          <Routes>
            <Route path="/language-pack" element={<LanguagePackPage />} />
            <Route path="/exception/401" element={<h1>Unauthorized</h1>} />
          </Routes>
        </MemoryRouter>
      </OverlayProvider>
    </IntlProvider>,
  );
}

function openUpload() {
  fireEvent.click(screen.getByRole("button", { name: "Upload Language Pack" }));
  return within(screen.getByRole("dialog", { name: "Upload Language Pack" }));
}

function openAdd() {
  const dialog = openUpload();
  fireEvent.change(dialog.getByRole("combobox", { name: /^Language/ }), {
    target: { value: french.locale },
  });
  return dialog;
}

function chooseOtherLanguage(dialog: BoundFunctions<typeof queries>) {
  const option = dialog.getByRole<HTMLOptionElement>("option", {
    name: "Enter a custom language key…",
  });
  fireEvent.change(dialog.getByRole("combobox", { name: /^Language/ }), {
    target: { value: option.value },
  });
  return dialog.getByRole<HTMLInputElement>("textbox", {
    name: /^Language Key/,
  });
}

function openReplace() {
  fireEvent.click(
    screen.getByRole("button", { name: "Replace Français language pack" }),
  );
  return within(screen.getByRole("dialog", { name: "Replace Language Pack" }));
}

function openDelete() {
  const name = "Delete Français language pack";
  fireEvent.click(screen.getByRole("button", { name }));
  return within(screen.getByRole("dialog", { name }));
}

function chooseFile(
  dialog: BoundFunctions<typeof queries>,
  filename = "template.json",
) {
  const file = new File(['{"menu.dashboard":"Tableau de bord"}'], filename, {
    type: "application/json",
  });
  const group = dialog.getByRole("group", { name: "Translation File" });
  const input = group.querySelector<HTMLInputElement>('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [file] } });
  return file;
}

function publishButton(dialog: BoundFunctions<typeof queries>) {
  return dialog.getByRole<HTMLButtonElement>("button", { name: "Publish" });
}

function writes() {
  return fetchMock.mock.calls.filter(
    ([, init]) =>
      init?.method === "POST" ||
      init?.method === "PUT" ||
      init?.method === "DELETE",
  );
}

// The application type-check target is ES2020, before Promise.withResolvers.
function deferredResponse() {
  let finish!: (value: Response) => void;
  const promise = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  return { promise, finish };
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  // Node 26 also exposes Web Storage. Keep the tab session in the simulated browser.
  vi.stubGlobal("localStorage", jsdom.window.localStorage);
  vi.stubGlobal("sessionStorage", jsdom.window.sessionStorage);
  platformStore.setState({
    currentUser: {
      accountUuid: defaultAdminUuid,
      currentIdentity: Identity.Admin,
    },
  });
  startTabSession(sessionId);
});

afterEach(() => {
  cleanup();
  endTabSession(sessionId, true);
  platformStore.setState({ currentUser: {} });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("custom language pack administration", () => {
  it.each([
    { action: "upload", packs: [], open: openUpload },
    { action: "replace", packs: [originalPack], open: openReplace },
  ])(
    "shows the publishing notice before the $action fields",
    async ({ packs, open }) => {
      fetchMock.mockResolvedValueOnce(catalogResponse(packs));
      mount();
      await screen.findByRole("button", { name: "Upload Language Pack" });

      const dialog = open();
      const notice = dialog.getByText(
        enUS["appearance.languagePack.publicNotice"],
      );
      const language = dialog.getByRole("combobox", { name: /^Language/ });
      expect(
        notice.compareDocumentPosition(language) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    },
  );
  it("shows why language pack management is unavailable in English-only mode", () => {
    vi.stubGlobal("__ZSV_ENGLISH_ONLY__", true);
    mount();
    expect(screen.getByRole("status").textContent).toContain(
      enUS["appearance.languagePack.error.disabled"],
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the unavailable state when the catalog is disabled", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        enabled: false,
        templateRevision: null,
        suggestedLocales: [],
        packs: [],
      }),
    );
    mount();
    expect(
      await screen.findByText(enUS["appearance.languagePack.error.disabled"]),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Upload Language Pack" }),
    ).toBeNull();
  });

  it.each([
    {
      accountUuid: "ordinary-account",
      currentIdentity: Identity.NormalAccount,
    },
    { accountUuid: "delegated-administrator", currentIdentity: Identity.Admin },
  ])("denies direct access for $accountUuid", (currentUser) => {
    platformStore.setState({ currentUser });
    mount();
    expect(screen.getByRole("heading", { name: "Unauthorized" })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lets the default administrator retry a failed catalog read", async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ code: "PACK_UNAVAILABLE" }, { status: 503 }),
      )
      .mockResolvedValueOnce(catalogResponse([originalPack], updatedTemplate));
    mount();
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not load language packs.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText(french.label);
    expect(screen.getByText("Template Updated")).toBeTruthy();
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "Download current pack for Français",
      }).disabled,
    ).toBe(false);
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "Download English Template",
      }).disabled,
    ).toBe(false);
    expect(
      screen.getByRole("button", { name: "Upload Language Pack" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Replace Français language pack" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Delete Français language pack" }),
    ).toBeTruthy();
  });

  it("creates only an unused language with the template revision and current tab session", async () => {
    const previous = { ...originalPack, ...german };
    const response = deferredResponse();
    let packs = [previous];
    fetchMock.mockImplementation(async (url) =>
      url === api ? catalogResponse(packs) : response.promise,
    );
    const published = vi.fn();
    window.addEventListener("zsv:language-pack-published", published, {
      once: true,
    });
    try {
      mount();
      await screen.findByText(german.label);
      const dialog = openAdd();
      expect(dialog.queryByRole("option", { name: german.label })).toBeNull();
      expect(dialog.getByText(/before users sign in/)).toBeTruthy();
      const file = chooseFile(dialog, "template (2).json");
      expect(dialog.getByText(file.name)).toBeTruthy();
      fireEvent.click(publishButton(dialog));
      await waitFor(() => expect(publishButton(dialog).disabled).toBe(true));
      expect(
        dialog.getByRole<HTMLButtonElement>("button", { name: "Upload File" })
          .disabled,
      ).toBe(true);
      expect(
        dialog.getByRole<HTMLButtonElement>("button", { name: "Clear" })
          .disabled,
      ).toBe(true);
      fireEvent.click(publishButton(dialog));
      expect(writes()).toHaveLength(1);
      const [[url, init]] = writes();
      expect(url).toBe(`${api}/fr-FR`);
      expect(init?.method).toBe("POST");
      const headers = new Headers(init?.headers);
      expect(headers.get("X-ZSV-Template-Revision")).toBe(template);
      expect(headers.get("x-session-id")).toBe(sessionId);
      expect(headers.has("If-Match")).toBe(false);
      expect(headers.has("Content-Type")).toBe(false);
      const parts: [string, FormDataEntryValue][] = [];
      (init?.body as FormData).forEach((value, key) => {
        parts.push([key, value]);
      });
      expect(parts).toEqual([["file", file]]);
      packs = [previous, originalPack];
      await act(async () => {
        response.finish(Response.json(originalPack, { status: 201 }));
      });
      await screen.findByRole("button", {
        name: "Replace Français language pack",
      });
      expect(
        screen.getByRole<HTMLButtonElement>("button", {
          name: "Upload Language Pack",
        }).disabled,
      ).toBe(false);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(published).toHaveBeenCalledOnce();
    } finally {
      window.removeEventListener("zsv:language-pack-published", published);
    }
  });

  it("publishes a canonical custom locale and lists its returned label with all suggestions used", async () => {
    const existingPacks = [originalPack, { ...originalPack, ...german }];
    const customPack = {
      ...newPack,
      locale: "zh-Hant-TW",
      label: "繁體中文（台灣）",
    };
    fetchMock
      .mockResolvedValueOnce(catalogResponse(existingPacks))
      .mockResolvedValueOnce(Response.json(customPack, { status: 201 }))
      .mockResolvedValueOnce(catalogResponse([...existingPacks, customPack]));
    mount();
    await screen.findByText(french.label);
    const dialog = openUpload();
    expect(dialog.queryByRole("option", { name: french.label })).toBeNull();
    expect(dialog.queryByRole("option", { name: german.label })).toBeNull();
    expect(dialog.queryByRole("textbox", { name: /^Language Key/ })).toBeNull();
    const code = chooseOtherLanguage(dialog);
    expect(dialog.getByText(/Examples: pl-PL, team_ja/)).toBeTruthy();
    fireEvent.change(code, { target: { value: "  ZH-hant-tw  " } });
    const file = chooseFile(dialog);
    fireEvent.click(publishButton(dialog));
    await screen.findByRole("button", {
      name: `Replace ${customPack.label} language pack`,
    });
    expect(screen.getByText(customPack.locale)).toBeTruthy();
    expect(writes()).toHaveLength(1);
    const [[url, init]] = writes();
    expect(url).toBe(`${api}/zh-Hant-TW`);
    expect(init?.method).toBe("POST");
    expect((init?.body as FormData).get("file")).toBe(file);
  });

  it("checks custom codes and enables a Russian pack while preserving the selected file", async () => {
    fetchMock.mockResolvedValueOnce(catalogResponse([originalPack]));
    mount();
    await screen.findByText(french.label);
    const dialog = openUpload();
    const code = chooseOtherLanguage(dialog);
    const file = chooseFile(dialog);
    const publish = publishButton(dialog);

    const invalidCode = `pl-PL${" ".repeat(16)}extra`;
    fireEvent.change(code, { target: { value: invalidCode } });
    expect(code.value).toBe(invalidCode);
    expect(dialog.getByRole("alert").textContent).toContain(
      "Use up to 16 letters, digits, hyphens, or underscores.",
    );
    expect(publish.disabled).toBe(true);
    fireEvent.click(publish);

    fireEvent.change(code, { target: { value: "team@ja" } });
    expect(code.getAttribute("aria-invalid")).toBe("true");
    expect(publish.disabled).toBe(true);

    for (const custom of ["bw-Test", "team_ja"]) {
      fireEvent.change(code, { target: { value: custom } });
      expect(dialog.queryByRole("alert")).toBeNull();
      expect(publish.disabled).toBe(false);
    }

    for (const reserved of ["zh-Hans-CN", "en-Latn-US"]) {
      fireEvent.change(code, { target: { value: reserved } });
      expect(dialog.getByRole("alert").textContent).toContain(
        "Built-in language codes are reserved.",
      );
      expect(publish.disabled).toBe(true);
    }

    fireEvent.change(code, { target: { value: "fR-fr" } });
    expect(dialog.getByRole("alert").textContent).toContain(
      "A pack already exists for this language.",
    );
    expect(publish.disabled).toBe(true);
    fireEvent.click(publish);

    expect(dialog.getByText(file.name)).toBeTruthy();
    expect(writes()).toHaveLength(0);
    fireEvent.change(code, { target: { value: "ru-RU" } });
    expect(dialog.queryByRole("alert")).toBeNull();
    expect(publish.disabled).toBe(false);
  });

  it("shows the unsupported language error alongside the code and keeps the file available", async () => {
    fetchMock
      .mockResolvedValueOnce(catalogResponse())
      .mockResolvedValueOnce(
        Response.json({ code: "UNSUPPORTED_LOCALE" }, { status: 422 }),
      );
    mount();
    await screen.findByRole("button", { name: "Upload Language Pack" });
    const dialog = openUpload();
    const code = chooseOtherLanguage(dialog);
    fireEvent.change(code, { target: { value: "ar-EG" } });
    const file = chooseFile(dialog);
    fireEvent.click(publishButton(dialog));
    expect((await dialog.findByRole("alert")).textContent).toContain(
      "This language is not supported",
    );
    expect(code.getAttribute("aria-invalid")).toBe("true");
    expect(dialog.getByText(file.name)).toBeTruthy();
    expect(publishButton(dialog).disabled).toBe(true);
    fireEvent.change(code, { target: { value: "pl-PL" } });
    expect(dialog.queryByRole("alert")).toBeNull();
    expect(publishButton(dialog).disabled).toBe(false);
  });

  it("refreshes after a custom locale conflict and lets users change the code without choosing the file again", async () => {
    const polish = { ...originalPack, locale: "pl-PL", label: "polski" };
    fetchMock
      .mockResolvedValueOnce(catalogResponse())
      .mockResolvedValueOnce(
        Response.json({ code: "PACK_EXISTS" }, { status: 409 }),
      )
      .mockResolvedValueOnce(catalogResponse([polish]));
    mount();
    await screen.findByRole("button", { name: "Upload Language Pack" });
    const dialog = openUpload();
    const code = chooseOtherLanguage(dialog);
    fireEvent.change(code, { target: { value: "pl-PL" } });
    const file = chooseFile(dialog);
    fireEvent.click(publishButton(dialog));
    await screen.findByText(polish.label);
    expect(dialog.getByRole("alert").textContent).toContain(
      "A pack already exists for this language.",
    );
    expect(publishButton(dialog).disabled).toBe(true);
    expect(dialog.getByText(file.name)).toBeTruthy();
    fireEvent.change(code, { target: { value: "es-419" } });
    expect(dialog.queryByRole("alert")).toBeNull();
    expect(publishButton(dialog).disabled).toBe(false);
  });

  it("retains the selected locale and file after a template conflict until a new file is selected", async () => {
    let current = template;
    fetchMock.mockImplementation(async (url) => {
      if (url === api) return catalogResponse([], current);
      if (current === template) {
        current = updatedTemplate;
        return Response.json({ code: "TEMPLATE_CHANGED" }, { status: 409 });
      }
      return Response.json(originalPack, { status: 201 });
    });
    mount();
    await screen.findByRole("button", { name: "Upload Language Pack" });
    const dialog = openAdd();
    const file = chooseFile(dialog);
    fireEvent.click(publishButton(dialog));
    const fileField = within(
      dialog.getByRole("group", { name: "Translation File" }),
    );
    const message = await fileField.findByRole("alert");
    expect(message.textContent).toContain("Download it again");
    const chooser = fileField.getByRole("button", { name: "Upload File" });
    expect(chooser.getAttribute("aria-describedby")?.split(" ")).toContain(
      message.id,
    );
    expect(dialog.getAllByRole("alert")).toEqual([message]);
    expect(dialog.getByRole<HTMLSelectElement>("combobox").value).toBe(
      french.locale,
    );
    expect(dialog.getByText(file.name)).toBeTruthy();
    expect(publishButton(dialog).disabled).toBe(true);
    const download = dialog.getByRole<HTMLButtonElement>("button", {
      name: "Download English Template",
    });
    await waitFor(() => expect(download.disabled).toBe(false));
    chooseFile(dialog, file.name);
    fireEvent.click(publishButton(dialog));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      new Headers(writes()[1][1]?.headers).get("X-ZSV-Template-Revision"),
    ).toBe(updatedTemplate);
  });

  it("locks a replacement to the revision at open and requires reopening after a conflict", async () => {
    let pack = originalPack;
    fetchMock.mockImplementation(async (url) => {
      if (url === api) return catalogResponse([pack]);
      if (pack === originalPack) {
        pack = newPack;
        return Response.json({ code: "REVISION_CONFLICT" }, { status: 409 });
      }
      return Response.json(pack);
    });
    mount();
    await screen.findByText(french.label);
    const dialog = openReplace();
    const language = dialog.getByRole<HTMLSelectElement>("combobox");
    expect(language.disabled).toBe(true);
    expect(language.value).toBe(french.locale);
    expect(
      dialog.queryByRole("option", { name: "Enter a custom language key…" }),
    ).toBeNull();
    expect(dialog.queryByRole("textbox", { name: /^Language Key/ })).toBeNull();
    const file = chooseFile(dialog);
    fireEvent.click(publishButton(dialog));
    await dialog.findByText(/reopen Replace/);
    expect(dialog.getByText(file.name)).toBeTruthy();
    expect(publishButton(dialog).disabled).toBe(true);
    expect(writes()).toHaveLength(1);
    expect(writes()[0][1]?.method).toBe("PUT");
    expect(new Headers(writes()[0][1]?.headers).get("If-Match")).toBe(
      `"${originalPack.revision}"`,
    );
    const cancel = dialog.getByRole<HTMLButtonElement>("button", {
      name: "Cancel",
    });
    await waitFor(() => expect(cancel.disabled).toBe(false));
    fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    const replace = screen.getByRole<HTMLButtonElement>("button", {
      name: "Replace Français language pack",
    });
    await waitFor(() => expect(replace.disabled).toBe(false));
    const reopened = openReplace();
    chooseFile(reopened);
    fireEvent.click(publishButton(reopened));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(new Headers(writes()[1][1]?.headers).get("If-Match")).toBe(
      `"${newPack.revision}"`,
    );
  });

  it("shows the removal impact and leaves the pack unchanged on cancel", async () => {
    fetchMock.mockResolvedValueOnce(catalogResponse([originalPack]));
    mount();
    await screen.findByText(french.label);
    openDelete();
    const dialog = within(
      screen.getByRole("dialog", {
        name: "Delete Français language pack",
        description:
          /will disappear from the language choices.*switch to English/,
      }),
    );
    fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Delete Français language pack" }),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("deletes once with the opened revision, refreshes the list, and frees the language for upload", async () => {
    const germanPack = { ...originalPack, ...german };
    let packs = [germanPack, originalPack];
    const response = deferredResponse();
    fetchMock.mockImplementation(async (url) =>
      url === api ? catalogResponse(packs) : response.promise,
    );
    const deleted = vi.fn();
    window.addEventListener("zsv:language-pack-deleted", deleted);
    try {
      mount();
      await screen.findByText(french.label);
      const upload = screen.getByRole<HTMLButtonElement>("button", {
        name: "Upload Language Pack",
      });
      expect(upload.disabled).toBe(false);
      const dialog = openDelete();
      const confirm = dialog.getByRole<HTMLButtonElement>("button", {
        name: "Delete",
      });
      fireEvent.click(confirm);
      expect(confirm.disabled).toBe(true);
      expect(
        dialog.getByRole<HTMLButtonElement>("button", { name: "Cancel" })
          .disabled,
      ).toBe(true);
      expect(dialog.getByRole("status").textContent).toBe(
        "Deleting language pack…",
      );
      fireEvent.click(confirm);
      expect(writes()).toHaveLength(1);
      const [[url, init]] = writes();
      expect(url).toBe(`${api}/${french.locale}`);
      expect(init?.method).toBe("DELETE");
      const headers = new Headers(init?.headers);
      expect(headers.get("If-Match")).toBe(`"${originalPack.revision}"`);
      expect(headers.get("x-session-id")).toBe(sessionId);
      expect(deleted).not.toHaveBeenCalled();

      packs = [germanPack];
      await act(async () => {
        response.finish(new Response(null, { status: 204 }));
      });
      await waitFor(() => expect(upload.disabled).toBe(false));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByText(french.label)).toBeNull();
      expect(screen.getByText(german.label)).toBeTruthy();
      expect(fetchMock.mock.calls.filter(([url]) => url === api)).toHaveLength(
        2,
      );
      expect(deleted).toHaveBeenCalledOnce();
      const uploadDialog = openAdd();
      expect(
        uploadDialog.getByRole("option", { name: french.label }),
      ).toBeTruthy();
      expect(
        uploadDialog.queryByRole("option", { name: german.label }),
      ).toBeNull();
    } finally {
      window.removeEventListener("zsv:language-pack-deleted", deleted);
    }
  });

  it("refreshes after a deletion conflict and requires reopening with the new revision", async () => {
    let pack: typeof originalPack | undefined = originalPack;
    fetchMock.mockImplementation(async (url) => {
      if (url === api) return catalogResponse(pack ? [pack] : []);
      if (pack === originalPack) {
        pack = newPack;
        return Response.json({ code: "REVISION_CONFLICT" }, { status: 409 });
      }
      pack = undefined;
      return new Response(null, { status: 204 });
    });
    mount();
    await screen.findByText(french.label);
    const dialog = openDelete();
    const confirm = dialog.getByRole<HTMLButtonElement>("button", {
      name: "Delete",
    });
    fireEvent.click(confirm);
    expect((await dialog.findByRole("alert")).textContent).toContain(
      "reopen Delete from the updated list",
    );
    const cancel = dialog.getByRole<HTMLButtonElement>("button", {
      name: "Cancel",
    });
    await waitFor(() => expect(cancel.disabled).toBe(false));
    expect(confirm.disabled).toBe(true);
    fireEvent.click(confirm);
    expect(writes()).toHaveLength(1);
    expect(fetchMock.mock.calls.filter(([url]) => url === api)).toHaveLength(2);
    fireEvent.click(cancel);
    const reopened = openDelete();
    fireEvent.click(reopened.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      writes().map(([, init]) => new Headers(init?.headers).get("If-Match")),
    ).toEqual([`"${originalPack.revision}"`, `"${newPack.revision}"`]);
  });

  it.each([
    {
      status: 401,
      code: "UNAUTHENTICATED",
      message: "Sign in again before deleting",
    },
    {
      status: 403,
      code: "FORBIDDEN",
      message: "You do not have permission to delete language packs.",
    },
    {
      status: 404,
      code: "FEATURE_DISABLED",
      message: "This edition does not support custom language packs.",
    },
    {
      status: 503,
      code: "PACK_UNAVAILABLE",
      message: "Could not delete the language pack. Try again later.",
    },
  ])(
    "keeps the pack on $status $code and shows the error in the confirmation",
    async ({ status, code, message }) => {
      fetchMock
        .mockResolvedValueOnce(catalogResponse([originalPack]))
        .mockResolvedValueOnce(Response.json({ code }, { status }));
      mount();
      await screen.findByText(french.label);
      const dialog = openDelete();
      fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
      expect((await dialog.findByRole("alert")).textContent).toContain(message);
      expect(
        dialog.getByRole<HTMLButtonElement>("button", { name: "Delete" })
          .disabled,
      ).toBe(status === 404);
      fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
      expect(
        screen.getByRole("button", { name: "Delete Français language pack" }),
      ).toBeTruthy();
      expect(writes()).toHaveLength(1);
    },
  );

  it("does not send a deletion from a signed-out tab", async () => {
    fetchMock.mockResolvedValueOnce(catalogResponse([originalPack]));
    mount();
    await screen.findByText(french.label);
    const dialog = openDelete();
    endTabSession(sessionId);
    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
    expect((await dialog.findByRole("alert")).textContent).toContain(
      "Sign in again before deleting",
    );
    expect(writes()).toHaveLength(0);
  });

  it("displays the validation count and known keys without disclosing unknown keys or submitted values", async () => {
    fetchMock.mockImplementation(async (url) =>
      url === api
        ? catalogResponse()
        : Response.json(
            {
              code: "INVALID_PACK",
              issueCount: 26,
              value: "do-not-display-this-value",
              issues: [
                { code: "INVALID_ICU", key: "menu.dashboard" },
                { code: "INVALID_VALUE" },
              ],
            },
            { status: 422 },
          ),
    );
    mount();
    await screen.findByRole("button", { name: "Upload Language Pack" });
    const dialog = openAdd();
    const file = chooseFile(dialog);
    fireEvent.click(publishButton(dialog));
    const text = (await dialog.findByRole("alert")).textContent;
    expect(text).toContain("26 validation issues");
    expect(text).toContain("invalid message formatting for this language");
    expect(text).toContain("menu.dashboard");
    expect(text).toContain("The value must be a string.");
    expect(text).not.toMatch(/do-not-display/);
    expect(dialog.getByText(file.name)).toBeTruthy();
  });

  it("accepts a renamed JSON file and prevents a write from a signed-out tab", async () => {
    fetchMock.mockResolvedValueOnce(catalogResponse());
    mount();
    await screen.findByRole("button", { name: "Upload Language Pack" });
    const dialog = openAdd();
    chooseFile(dialog, "translations.json");
    expect(publishButton(dialog).disabled).toBe(false);
    endTabSession(sessionId);
    fireEvent.click(publishButton(dialog));
    expect((await dialog.findByRole("alert")).textContent).toContain(
      "Sign in again before publishing.",
    );
    expect(writes()).toHaveLength(0);
  });

  it("clears an invalid file, returns focus to the chooser, and accepts the same filename again", async () => {
    fetchMock.mockResolvedValueOnce(catalogResponse());
    mount();
    await screen.findByRole("button", { name: "Upload Language Pack" });
    const dialog = openAdd();
    const chooser = dialog.getByRole("button", { name: "Upload File" });
    const invalid = chooseFile(dialog, "translations.txt");
    expect(dialog.getByRole("alert").textContent).toContain(
      "Select a .json file.",
    );
    expect(chooser.getAttribute("aria-invalid")).toBe("true");
    fireEvent.click(dialog.getByRole("button", { name: "Clear" }));
    expect(document.activeElement).toBe(chooser);
    expect(dialog.queryByText(invalid.name)).toBeNull();
    expect(dialog.queryByRole("alert")).toBeNull();
    expect(publishButton(dialog).disabled).toBe(true);

    const valid = chooseFile(dialog);
    fireEvent.click(dialog.getByRole("button", { name: "Clear" }));
    chooseFile(dialog, valid.name);
    expect(dialog.getByText(valid.name)).toBeTruthy();
    expect(publishButton(dialog).disabled).toBe(false);
  });

  it("exports the template and the merged pack under distinct JSON filenames", async () => {
    const customPack = { ...originalPack, locale: "team_ja", label: "team_ja" };
    fetchMock.mockImplementation(async (url) => {
      if (url === api) return catalogResponse([customPack], updatedTemplate);
      if (url === `${api}/template?revision=${updatedTemplate}`) {
        return Response.json(
          { "menu.dashboard": "Dashboard", "menu.added": "New entry" },
          {
            headers: { "X-ZSV-Template-Revision": updatedTemplate },
          },
        );
      }
      if (
        url ===
        `${api}/${customPack.locale}/messages?revision=${customPack.revision}&templateRevision=${updatedTemplate}`
      ) {
        return Response.json({
          "menu.dashboard": "Accueil",
          "customer.hint": "Guide",
        });
      }
      return Response.json({ code: "PACK_NOT_FOUND" }, { status: 404 });
    });
    vi.stubGlobal("Blob", NodeBlob);
    const createObjectURL = vi.fn<(blob: Blob) => string>(
      () => "blob:language-pack-test",
    );
    const revokeObjectURL = vi.fn();
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = createObjectURL;
        static revokeObjectURL = revokeObjectURL;
      },
    );
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function (this: HTMLAnchorElement) {
        names.push(this.download);
      },
    );
    mount();
    fireEvent.click(
      await screen.findByRole("button", { name: "Download English Template" }),
    );
    await waitFor(() => expect(names).toEqual(["template.json"]));
    fireEvent.click(
      screen.getByRole("button", {
        name: `Download current pack for ${customPack.label}`,
      }),
    );
    await waitFor(() =>
      expect(names).toEqual(["template.json", "team_ja.json"]),
    );
    const [[english], [pack]] = createObjectURL.mock.calls;
    expect(JSON.parse(await english.text())).toEqual({
      "menu.dashboard": "Dashboard",
      "menu.added": "New entry",
    });
    expect(JSON.parse(await pack.text())).toEqual({
      "menu.dashboard": "Accueil",
      "menu.added": "New entry",
      "customer.hint": "Guide",
    });
  });
});
