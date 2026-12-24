import { createHash } from 'node:crypto'

import { LanguagePackError } from './language-pack-error'
import { MAX_OVERRIDE_BYTES, MAX_VALUE_BYTES } from './language-pack-store'
import type { LanguagePackTemplate } from './language-pack-template'
import { validateLanguagePack } from './language-pack-validation'

function template(messages: Record<string, string>): LanguagePackTemplate {
  return { raw: Buffer.from(JSON.stringify(messages)), messages, templateRevision: 'a'.repeat(64) }
}

function validate(
  messages: Record<string, unknown>,
  expected: Record<string, string>,
  locale = 'fr-FR'
) {
  return validateLanguagePack(Buffer.from(JSON.stringify(messages)), template(expected), locale)
}

function rejected(action: () => unknown) {
  try {
    action()
  } catch (error) {
    if (!(error instanceof LanguagePackError)) throw error
    expect(error.getStatus()).toBe(422)
    expect(error.code).toBe('INVALID_PACK')
    return error.getResponse()
  }
  throw new Error('Expected language pack to be rejected')
}

function expectIssue(action: () => unknown, code: string, key?: string) {
  expect(rejected(action)).toMatchObject({
    code: 'INVALID_PACK',
    issues: expect.arrayContaining([key === undefined ? { code } : { code, key }])
  })
}

function translate(source: string, value: string, locale = 'fr-FR') {
  return validate({ message: value }, { message: source }, locale)
}

it('preserves exact strings, skips identical entries and accepts a UTF-8 BOM', () => {
  const original = template({ headline: 'Title', blank: ' ', empty: '', broken: '{open' })
  const bytes = Buffer.concat([
    Buffer.from([0xef, 0xbb, 0xbf]),
    Buffer.from('{"empty":"","headline":"  Titre é  ","broken":"{open","blank":" "}')
  ])
  expect(validateLanguagePack(bytes, original, 'fr-FR')).toEqual({
    headline: {
      sourceSha256: createHash('sha256').update('Title').digest('hex'),
      value: '  Titre é  '
    }
  })
  expect(validate({ blank: '\t', empty: 'Nouveau' }, { blank: ' ', empty: '' })).toEqual({
    blank: { sourceSha256: createHash('sha256').update(' ').digest('hex'), value: '\t' },
    empty: { sourceSha256: createHash('sha256').update('').digest('hex'), value: 'Nouveau' }
  })
})

it.each([
  ['{ "message": "Hello", }', 'INVALID_JSON'],
  ['{ /* comment */ "message": "Hello" }', 'INVALID_JSON'],
  ['{"message":"bad\\x"}', 'INVALID_JSON'],
  ['{"message":01}', 'INVALID_JSON'],
  ['{"message":"Hello"} {}', 'INVALID_JSON'],
  ['"Hello"', 'INVALID_SHAPE'],
  ['["Hello"]', 'INVALID_SHAPE'],
  ['{"constructor":"secret"}', 'INVALID_SHAPE'],
  ['{"__proto__":"secret"}', 'INVALID_SHAPE'],
  ['{"prototype":"secret"}', 'INVALID_SHAPE']
])('rejects invalid encodings or schema in %s', (json, code) => {
  expectIssue(
    () => validateLanguagePack(Buffer.from(json), template({ message: 'Hello' }), 'fr-FR'),
    code
  )
})

it('rejects escaped duplicates by decoded key', () => {
  const json = Buffer.from('{"message":"Hello","\\u006dessage":"Bonjour"}')
  expectIssue(
    () => validateLanguagePack(json, template({ message: 'Hello' }), 'fr-FR'),
    'DUPLICATE_KEY',
    'message'
  )
})

it('rejects malformed UTF-8 without disclosing uploaded bytes', () => {
  const result = rejected(() =>
    validateLanguagePack(Buffer.from([0xc3, 0x28]), template({ message: 'Hello' }), 'fr-FR')
  )
  expect(result).toEqual({
    code: 'INVALID_PACK',
    issues: [{ code: 'INVALID_UTF8' }],
    issueCount: 1
  })
})

it.each([false, null, 22])('rejects non-string value %s', value => {
  expectIssue(() => validate({ message: value }, { message: 'Hello' }), 'INVALID_VALUE', 'message')
})

it('rejects a nested value before traversing its contents', () => {
  const json = Buffer.from(`{"message":${'['.repeat(4096)}"value"${']'.repeat(4096)}}`)
  expectIssue(
    () => validateLanguagePack(json, template({ message: 'Hello' }), 'fr-FR'),
    'INVALID_SHAPE',
    'message'
  )
  expectIssue(
    () => validate({ message: { value: 'secret' } }, { message: 'Hello' }),
    'INVALID_SHAPE',
    'message'
  )
})

it('accepts omissions and custom keys, and caps issues without exposing submitted keys or values', () => {
  expect(validate({ 'customer.title': 'Bienvenue' }, { message: 'Hello' })).toEqual({
    'customer.title': { sourceSha256: null, value: 'Bienvenue' }
  })
  expect(validate({}, { message: 'Hello' })).toEqual({})
  const input = Object.fromEntries(
    Array.from({ length: 25 }, (_, index) => [`private-${index}`, false])
  )
  const result = rejected(() => validate(input, { message: 'Hello' }))
  expect(result).toEqual({
    code: 'INVALID_PACK',
    issueCount: 25,
    issues: Array(20).fill({ code: 'INVALID_VALUE' })
  })
  expect(JSON.stringify(result)).not.toContain('private-')
})

it('accepts blank translations and counts value size in UTF-8 bytes', () => {
  expect(translate('Hello', ' \u00a0\t').message.value).toBe(' \u00a0\t')
  const limit = 'é'.repeat(MAX_VALUE_BYTES / 2)
  expect(translate('Hello', limit).message.value).toBe(limit)
  expectIssue(() => translate('Hello', `${limit}a`), 'VALUE_TOO_LARGE', 'message')
})

it('counts dictionary keys, stored hashes and JSON escaping in the total override limit', () => {
  const long = '"'.repeat(MAX_VALUE_BYTES)
  const entries = Math.ceil(MAX_OVERRIDE_BYTES / (MAX_VALUE_BYTES * 2))
  const source = Object.fromEntries(
    Array.from({ length: entries }, (_, index) => [`message-${index}`, 'English'])
  )
  const value = Object.fromEntries(Object.keys(source).map(key => [key, long]))
  const entry = { sourceSha256: 'a'.repeat(64), value: long }
  const size = Buffer.byteLength(
    JSON.stringify(Object.fromEntries(Object.keys(value).map(key => [key, entry])))
  )
  const first = Object.keys(value)[0]
  const surplus = size - MAX_OVERRIDE_BYTES
  value[first] = long.slice(Math.ceil(surplus / 2)) + (surplus % 2 ? 'a' : '')
  expect(Buffer.byteLength(JSON.stringify(validate(value, source)))).toBe(MAX_OVERRIDE_BYTES)
  value[first] += 'a'
  expectIssue(() => validate(value, source), 'PACK_TOO_LARGE')
})

it('supports reordering arguments, tags and options with the same nested structure', () => {
  const source =
    'Hello {name}. {gender, select, female {<bold><em>{date, date}</em></bold>} other {{amount, number}}}'
  const value =
    '{gender, select, other {{amount, number}} female {<bold><em>{date, date, short}</em></bold>}}, {name} !'
  expect(translate(source, value).message.value).toBe(value)
})

it('supports legal target cardinal and ordinal categories using the source other branch', () => {
  const cardinal =
    '{n, plural, offset:1 =0 {Nobody} one {<item># {name}</item>} other {<item># {name}</item>}}'
  const french =
    '{n, plural, offset:1 other {<item>{name} #</item>} many {<item># {name}</item>} =0 {Personne}}'
  expect(translate(cardinal, french).message.value).toBe(french)
  const chineseStyle = '{n, plural, offset:1 =0 {なし} other {<item>{name} #</item>}}'
  expect(translate(cardinal, chineseStyle, 'ja-JP').message.value).toBe(chineseStyle)
  const ordinal = '{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}'
  const frenchOrdinal = '{n, selectordinal, one {#er} other {#e}}'
  expect(translate(ordinal, frenchOrdinal).message.value).toBe(frenchOrdinal)
})

it.each([
  ['{n, number}', '{n}'],
  ['{n}', '{m}'],
  ['{n, date}', '{n, time}'],
  ['{x, select, a {Hello} other {Hi}}', '{x, select, b {Salut} other {Bonjour}}'],
  [
    '{n, plural, one {# apple} other {# apples}}',
    '{n, selectordinal, one {# pomme} other {# pommes}}'
  ],
  ['{n, plural, offset:1 other {# apples}}', '{n, plural, other {# pommes}}'],
  ['{n, plural, =1 {One} other {Several}}', '{n, plural, =2 {Deux} other {Plusieurs}}'],
  ['<a><b>{name}</b></a>', '<b><a>{name}</a></b>'],
  ['{n, plural, other {# apples}}', 'Pommes']
])('allows a different valid ICU message from %s to %s', (source, value) => {
  expect(translate(source, value).message.value).toBe(value)
})

it.each(['{open', '{n, plural, one {Un}}', '{n, plural, few {Pommes} other {Autres}}'])(
  'rejects invalid ICU for the target language in %s',
  value => {
    expectIssue(() => translate('Hello', value), 'INVALID_ICU', 'message')
  }
)

it('rejects deeply nested ICU without exposing the submitted text', () => {
  const value = `${'<x>'.repeat(3000)}private-value${'</x>'.repeat(3000)}`
  const result = rejected(() => translate('Hello', value))
  expect(result).toMatchObject({ issues: [expect.objectContaining({ key: 'message' })] })
  expect(JSON.stringify(result)).not.toContain('private-value')
})

it('permits translated Markdown labels with original destinations and references', () => {
  const source =
    '[Follow][docs], [direct](https://examples.invalid/guide "English").\n\n![Logo][logo]\n\n[docs]: https://examples.invalid\n[logo]: /img/logo.png'
  const value =
    '![Marque][logo], [guide](https://examples.invalid/guide "Français"), [suivre][docs].\n\n[logo]: /img/logo.png\n[docs]: https://examples.invalid'
  expect(translate(source, value).message.value).toBe(value)
})

it.each([
  ['Hello', '[Voir](/external)'],
  ['[Follow](/docs)', '[Suivre](/other)'],
  ['[Follow](/docs)', '[Suivre](/docs) et [plus](/docs)'],
  [
    '[See][docs]\n\n[docs]: /first\n[docs]: /second',
    '[Voir][docs]\n\n[docs]: /second\n[docs]: /first'
  ],
  ['See ![Logo](/img/logo.png)', 'Voir ![Logo](/img/other.png)'],
  ['[![Logo](/img/logo.png)](/home)', '[![Marque](/img/other.png)](/home)'],
  ['See https://examples.invalid/guide', 'Voir https://examples.invalid/other'],
  ['Hello', 'Voir www.examples.invalid'],
  ['Hello', 'Voir client@examples.invalid'],
  ['Hello', '<!-- raw markup -->'],
  ['Hello', '<img src="/example">'],
  ['Hello', "'<div>contenu</div>'"],
  [
    '{what, select, link {Help} other {Other}}',
    '[Voir]{what, select, link {(/extra)} other {Autres}}'
  ],
  [
    '{what, select, link {[Help](/docs)} other {[Support](/support)}}',
    '{what, select, link {[Aide](/support)} other {[Soutien](/docs)}}'
  ],
  ['Destination: {name}', '[Voir]({name})'],
  ['{gap} Help', '[Voir]{gap}(/extra)'],
  ['<bold>See help</bold>', '<bold>[Voir](/extra)</bold>']
])('rejects changed Markdown or raw HTML from %s to %s', (source, value) => {
  expectIssue(() => translate(source, value), 'UNSAFE_MARKUP', 'message')
})

it('keeps existing valid destinations after ICU formatting', () => {
  const source = '[Help]{what, select, link {(/docs)} other {Other}}'
  const value = '[Aide]{what, select, link {(/docs)} other {Autre}}'
  expect(translate(source, value).message.value).toBe(value)
  const dynamic = '[Voir le projet](/projects/{project})'
  expect(translate('[View project](/projects/{project})', dynamic).message.value).toBe(dynamic)
})

it('allows safe replacements of English text that contains invalid ICU or markup', () => {
  for (const source of ['Select {what', '<br/>Raw HTML', 'See <a href="/docs">help</a>']) {
    expect(translate(source, source)).toEqual({})
    expect(translate(source, 'Voir').message.value).toBe('Voir')
  }
  expect(translate('[Help](/docs)', 'Aide').message.value).toBe('Aide')
})

it('prevents custom-only keys from introducing Markdown destinations or raw HTML', () => {
  expectIssue(() => validate({ 'customer.help': '[Aide](/docs)' }, {}), 'UNSAFE_MARKUP')
  expectIssue(() => validate({ 'customer.help': '<br/>Aide' }, {}), 'UNSAFE_MARKUP')
})
