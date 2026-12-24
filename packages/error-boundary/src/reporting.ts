import type {
  ErrorBoundaryDiagnosticsPayload,
  ErrorBoundaryLocationSnapshot,
} from "./diagnostics";

const DEFAULT_ERROR_COLLECT_ENDPOINT = "/api/error-collect";

const DIAGNOSTIC_TEXT_TOKEN_PATTERN = /[^\s"'<>([{]+/g;

const ABSOLUTE_URL_PATTERN = /^[a-zA-Z][\w+.-]*:\/\//;

const BARE_URL_BEFORE_QUERY_PATTERN =
  /(?:^|[=,:;])(?:(?:[\w-]+\.)+[\w-]{2,63}|localhost|(?:\d{1,3}\.){3}\d{1,3})(?::\d{1,5})?$/i;

export type ReportErrorBoundaryDiagnosticsOptions = {
  product: string;
  endpoint?: string;
};

export type ErrorBoundaryDiagnosticsReport = ErrorBoundaryDiagnosticsPayload & {
  schemaVersion: 1;
  product: string;
};

const removeQueryAndHash = (value: string): string => {
  const boundaryIndex = value.search(/[?#]/);
  return boundaryIndex === -1 ? value : value.slice(0, boundaryIndex);
};

const sanitizeUrl = (value: string): string => {
  const isProtocolRelative = value.startsWith("//");
  if (!ABSOLUTE_URL_PATTERN.test(value) && !isProtocolRelative) {
    return removeQueryAndHash(value);
  }

  try {
    const url = new URL(isProtocolRelative ? `https:${value}` : value);
    url.username = "";
    url.password = "";
    url.search = "";
    url.hash = "";

    const sanitized = url.toString();
    return isProtocolRelative ? sanitized.slice("https:".length) : sanitized;
  } catch {
    const withoutUserInfo = value.replace(
      /^([a-zA-Z][\w+.-]*:\/\/|\/\/)[^/@\s]+@/,
      "$1",
    );
    return removeQueryAndHash(withoutUserInfo);
  }
};

const getFirstQueryOrHashIndex = (value: string): number => {
  const queryIndex = value.indexOf("?");
  const hashIndex = value.indexOf("#");

  if (queryIndex === -1) {
    return hashIndex;
  }
  if (hashIndex === -1) {
    return queryIndex;
  }
  return Math.min(queryIndex, hashIndex);
};

const isUrlBeforeQuery = (value: string): boolean => {
  return (
    value.includes("/") ||
    value.includes("\\") ||
    BARE_URL_BEFORE_QUERY_PATTERN.test(value)
  );
};

const getAbsoluteUrlStart = (token: string): number => {
  const schemeSeparatorIndex = token.indexOf("://");
  const protocolRelativeIndex = token.indexOf("//");
  const schemeUrlStart = (() => {
    if (schemeSeparatorIndex === -1) {
      return -1;
    }

    let start = schemeSeparatorIndex - 1;
    while (start >= 0 && /[\w+.-]/.test(token[start] ?? "")) {
      start -= 1;
    }
    return start + 1;
  })();
  const absoluteUrlStart =
    protocolRelativeIndex >= 0 &&
    (schemeUrlStart === -1 || protocolRelativeIndex < schemeUrlStart)
      ? protocolRelativeIndex
      : schemeUrlStart;

  return absoluteUrlStart;
};

const sanitizeAbsoluteUrlInToken = (token: string): string | undefined => {
  const absoluteUrlStart = getAbsoluteUrlStart(token);

  if (absoluteUrlStart >= 0) {
    const tokenPrefix = token.slice(0, absoluteUrlStart);
    return `${tokenPrefix}${sanitizeUrl(token.slice(absoluteUrlStart))}`;
  }

  return undefined;
};

const sanitizeDiagnosticTextToken = (token: string): string => {
  const boundaryIndex = getFirstQueryOrHashIndex(token);
  if (boundaryIndex >= 0) {
    const valueBeforeQuery = token.slice(0, boundaryIndex);
    if (isUrlBeforeQuery(valueBeforeQuery)) {
      return sanitizeAbsoluteUrlInToken(valueBeforeQuery) ?? valueBeforeQuery;
    }
  }

  return sanitizeAbsoluteUrlInToken(token) ?? token;
};

const sanitizeEmbeddedUrls = (
  value: string | undefined,
): string | undefined => {
  return value?.replace(DIAGNOSTIC_TEXT_TOKEN_PATTERN, (token) =>
    sanitizeDiagnosticTextToken(token),
  );
};

const sanitizeLocation = (
  location: ErrorBoundaryLocationSnapshot | undefined,
): ErrorBoundaryLocationSnapshot | undefined => {
  if (!location) {
    return undefined;
  }

  return {
    href:
      typeof location.href === "string"
        ? sanitizeUrl(location.href)
        : undefined,
    pathname:
      typeof location.pathname === "string"
        ? removeQueryAndHash(location.pathname)
        : undefined,
  };
};

const createReport = (
  diagnostics: ErrorBoundaryDiagnosticsPayload,
  product: string,
): ErrorBoundaryDiagnosticsReport => {
  return {
    schemaVersion: 1,
    product,
    source: diagnostics.source,
    timestamp: diagnostics.timestamp,
    location: sanitizeLocation(diagnostics.location),
    error: {
      name: diagnostics.error.name,
      message: sanitizeEmbeddedUrls(diagnostics.error.message) ?? "",
      stack: sanitizeEmbeddedUrls(diagnostics.error.stack),
    },
    componentStack: sanitizeEmbeddedUrls(diagnostics.componentStack),
    dom: diagnostics.dom
      ? {
          canvasCount: diagnostics.dom.canvasCount,
          bizchartsElementCount: diagnostics.dom.bizchartsElementCount,
          activeElement: diagnostics.dom.activeElement,
        }
      : undefined,
    resources: diagnostics.resources.map((resource) => {
      return {
        name: sanitizeUrl(resource.name),
        initiatorType: resource.initiatorType,
        startTime: resource.startTime,
        duration: resource.duration,
        transferSize: resource.transferSize,
        decodedBodySize: resource.decodedBodySize,
      };
    }),
  };
};

export const reportErrorBoundaryDiagnostics = async (
  diagnostics: ErrorBoundaryDiagnosticsPayload,
  options: ReportErrorBoundaryDiagnosticsOptions,
): Promise<boolean> => {
  if (
    typeof window === "undefined" ||
    !window ||
    typeof globalThis.fetch !== "function"
  ) {
    return false;
  }

  try {
    const response = await globalThis.fetch(
      options.endpoint ?? DEFAULT_ERROR_COLLECT_ENDPOINT,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(createReport(diagnostics, options.product)),
      },
    );

    return response.ok;
  } catch {
    return false;
  }
};
