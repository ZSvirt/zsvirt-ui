import { isLanguagePackLocaleKey } from "./locale";

const LANGUAGE_PACK_API = "/api/zsv/language-packs";
export const LANGUAGE_PACK_PUBLISHED_EVENT = "zsv:language-pack-published";
export const LANGUAGE_PACK_DELETED_EVENT = "zsv:language-pack-deleted";
export const LANGUAGE_PACK_MAX_FILE_BYTES = 8 * 1024 * 1024;

interface LanguagePackChoice {
  locale: string;
  label: string;
}

export interface PublishedLanguagePack extends LanguagePackChoice {
  revision: string;
  sourceTemplateRevision: string;
}

export type LanguagePackCatalog = {
  suggestedLocales: LanguagePackChoice[];
  packs: PublishedLanguagePack[];
} & (
  | { enabled: true; templateRevision: string }
  | { enabled: false; templateRevision: null }
);

interface LanguagePackIssue {
  code: string;
  key?: string;
}

type LanguagePackDictionary = Record<string, string>;

const TEMPLATE_REVISION = /^[0-9a-f]{64}$/;
const PACK_REVISION =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export class LanguagePackRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly issues: readonly LanguagePackIssue[] = [],
    readonly issueCount: number = issues.length,
    options?: ErrorOptions,
  ) {
    super(`Language pack HTTP ${status}: ${code}`, options);
    this.name = "LanguagePackRequestError";
  }
}

function isIssue(issue: unknown): issue is LanguagePackIssue {
  return (
    typeof issue === "object" &&
    issue !== null &&
    "code" in issue &&
    typeof issue.code === "string" &&
    (!("key" in issue) ||
      issue.key === undefined ||
      typeof issue.key === "string")
  );
}

async function requireLanguagePackResponse(response: Response): Promise<void> {
  if (response.ok) return;
  let body: unknown;
  try {
    body = await response.json();
  } catch (cause) {
    throw new LanguagePackRequestError(
      response.status,
      "REQUEST_FAILED",
      [],
      0,
      { cause },
    );
  }
  if (
    typeof body !== "object" ||
    !body ||
    !("code" in body) ||
    typeof body.code !== "string"
  ) {
    throw new LanguagePackRequestError(response.status, "REQUEST_FAILED");
  }
  const issues =
    "issues" in body && Array.isArray(body.issues)
      ? body.issues.filter(isIssue)
      : [];
  throw new LanguagePackRequestError(
    response.status,
    body.code,
    issues,
    "issueCount" in body &&
      typeof body.issueCount === "number" &&
      Number.isInteger(body.issueCount) &&
      body.issueCount >= issues.length
      ? body.issueCount
      : issues.length,
  );
}

async function request<T>(
  url: string,
  timeout: number,
  read: (response: Response) => T | Promise<T>,
  options?: RequestInit,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      ...options,
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    });
    await requireLanguagePackResponse(response);
    return await read(response);
  } finally {
    clearTimeout(timer);
  }
}

function isChoice(value: unknown): value is LanguagePackChoice {
  return (
    typeof value === "object" &&
    value !== null &&
    "locale" in value &&
    "label" in value &&
    typeof value.locale === "string" &&
    isLanguagePackLocaleKey(value.locale) &&
    typeof value.label === "string" &&
    value.label.trim().length > 0
  );
}

function isPublished(value: unknown): value is PublishedLanguagePack {
  return (
    isChoice(value) &&
    "revision" in value &&
    "sourceTemplateRevision" in value &&
    typeof value.revision === "string" &&
    PACK_REVISION.test(value.revision) &&
    typeof value.sourceTemplateRevision === "string" &&
    TEMPLATE_REVISION.test(value.sourceTemplateRevision)
  );
}

async function readCatalog(): Promise<LanguagePackCatalog> {
  const body: unknown = await request(LANGUAGE_PACK_API, 5_000, (response) =>
    response.json(),
  );
  if (
    typeof body !== "object" ||
    !body ||
    !("suggestedLocales" in body) ||
    !("packs" in body) ||
    !("enabled" in body) ||
    !("templateRevision" in body) ||
    !Array.isArray(body.suggestedLocales) ||
    !Array.isArray(body.packs) ||
    !body.suggestedLocales.every(isChoice) ||
    !body.packs.every(isPublished)
  ) {
    throw new Error("Invalid language pack catalog");
  }
  const { enabled, templateRevision, suggestedLocales, packs } = body;
  if (
    enabled === false &&
    templateRevision === null &&
    !suggestedLocales.length &&
    !packs.length
  ) {
    return { enabled, templateRevision, suggestedLocales, packs };
  }
  if (
    enabled !== true ||
    typeof templateRevision !== "string" ||
    !TEMPLATE_REVISION.test(templateRevision)
  ) {
    throw new Error("Invalid language pack release");
  }
  return { enabled, templateRevision, suggestedLocales, packs };
}

let pendingCatalog: Promise<LanguagePackCatalog> | undefined;

export function getLanguagePackCatalog(): Promise<LanguagePackCatalog> {
  if (!pendingCatalog) {
    const requested = readCatalog().finally(() => {
      if (pendingCatalog === requested) pendingCatalog = undefined;
    });
    pendingCatalog = requested;
  }
  return pendingCatalog;
}

async function readDictionary(
  response: Response,
  allowEmpty: boolean,
): Promise<LanguagePackDictionary> {
  const body: unknown = await response.json();
  if (typeof body !== "object" || !body || Array.isArray(body)) {
    throw new Error("Invalid language pack dictionary");
  }
  const values = body as Record<string, unknown>;
  let hasEntries = false;
  for (const key in values) {
    if (
      key === "prototype" ||
      Object.prototype.hasOwnProperty.call(Object.prototype, key) ||
      typeof values[key] !== "string"
    ) {
      throw new Error("Invalid language pack dictionary entry");
    }
    hasEntries = true;
  }
  if (!allowEmpty && !hasEntries)
    throw new Error("Empty language pack template");
  return values as LanguagePackDictionary;
}

function readTemplate<T>(
  templateRevision: string,
  read: (response: Response) => Promise<T>,
): Promise<T> {
  const query = new URLSearchParams({ revision: templateRevision });
  return request(
    `${LANGUAGE_PACK_API}/template?${query}`,
    30_000,
    (response) => {
      if (
        response.headers.get("x-zsv-template-revision") !== templateRevision
      ) {
        throw new Error("Unexpected English template revision");
      }
      return read(response);
    },
  );
}

export function downloadLanguagePackTemplate(
  templateRevision: string,
): Promise<Blob> {
  return readTemplate(templateRevision, (response) => response.blob());
}

export function getLanguagePackTemplate(
  templateRevision: string,
): Promise<LanguagePackDictionary> {
  return readTemplate(templateRevision, (response) =>
    readDictionary(response, false),
  );
}

export async function getLanguagePackOverrides(
  pack: PublishedLanguagePack,
  templateRevision: string,
): Promise<LanguagePackDictionary> {
  const query = new URLSearchParams({
    revision: pack.revision,
    templateRevision,
  });
  return request(
    `${LANGUAGE_PACK_API}/${encodeURIComponent(pack.locale)}/messages?${query}`,
    30_000,
    (response) => readDictionary(response, true),
  );
}

interface LanguagePackPublication {
  locale: string;
  file: File;
  templateRevision: string;
  sessionId: string;
  expectedRevision?: string;
}

export async function publishLanguagePack({
  locale,
  file,
  sessionId,
  templateRevision,
  expectedRevision,
}: LanguagePackPublication): Promise<void> {
  const body = new FormData();
  body.append("file", file);
  const headers = new Headers({
    "x-session-id": sessionId,
    "X-ZSV-Template-Revision": templateRevision,
  });
  if (expectedRevision) headers.set("If-Match", `"${expectedRevision}"`);
  await request(
    `${LANGUAGE_PACK_API}/${encodeURIComponent(locale)}`,
    30_000,
    (response) => response.json(),
    { method: expectedRevision ? "PUT" : "POST", headers, body },
  );
  pendingCatalog = undefined;
}

export async function deleteLanguagePack(
  pack: PublishedLanguagePack,
  sessionId: string,
): Promise<void> {
  const headers = {
    "x-session-id": sessionId,
    "If-Match": `"${pack.revision}"`,
  };
  await request(
    `${LANGUAGE_PACK_API}/${encodeURIComponent(pack.locale)}`,
    30_000,
    () => undefined,
    { method: "DELETE", headers },
  );
  pendingCatalog = undefined;
}
