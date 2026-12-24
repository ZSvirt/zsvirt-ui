const SESSION_FIELDS: Record<string, true> = {
  'x-session-id': true,
  authorization: true,
  cookie: true,
  'set-cookie': true,
  sessionid: true,
  sessionuuid: true
}

const redactValue = (value: unknown): unknown => {
  if (typeof value === 'string') {
    return value
      .replace(/(\/accounts\/sessions\/)[0-9a-f]{32}(?=\/|\?|#|\s|$)/gi, '$1[Filtered]')
      .replace(/\bOAuth\s+[0-9a-f]{32}\b/gi, 'OAuth [Filtered]')
  }
  if (Array.isArray(value)) {
    return value.map(redactValue)
  }
  if (value && typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value)
    if (prototype !== Object.prototype && prototype !== null) {
      return value
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        SESSION_FIELDS[key.toLowerCase()] === true ? '[Filtered]' : redactValue(item)
      ])
    )
  }
  return value
}

// Sentry events are normalized records. Sanitize at both error and transaction
// export boundaries: a successful auth request can precede an unrelated failure.
export function redactSessionTelemetry<T>(event: T): T {
  return redactValue(event) as T
}
