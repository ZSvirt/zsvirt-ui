# ZSV internationalization

`@zstack/i18n` contains the ZSV locale dictionaries under [`src/zstack/zsv/locale/`](src/zstack/zsv/locale/). Update both `en-US.json` and `zh-CN.json` when adding user-facing messages. Keep message IDs and ICU placeholders consistent across locales.

The core shell loads dictionaries from `/i18n/zstack/zsv/locale/`. Regular builds package both dictionaries. English Only builds package `en-US.json` and select English at runtime.

For the optional source rewrite of Chinese `defaultMessage` values, see [English default message replacement](scripts/README-i18n-english-replacement.md).
