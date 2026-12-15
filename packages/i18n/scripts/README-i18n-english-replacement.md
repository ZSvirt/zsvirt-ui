# ZSV English default message replacement

The optional script replaces Chinese `defaultMessage` values in ZSV source files with the matching text from `../src/zstack/zsv/locale/en-US.json`. The Rsbuild English Only setting controls locale packaging and runtime language selection independently.

## Usage

Preview changes from the repository root. Omit `--dry-run` to write the changes.

```sh
node packages/i18n/scripts/replace-defaultmessage.cjs zsv --dry-run
```

The script scans `zsphere/apps`, `zsphere/shared`, and `zsphere/bff/src/ui-config`. The `zsv` argument is optional unless you pass an apps directory as the second positional argument. Existing callers can also set `I18N_PRODUCT=zsv`.

- Set `ZSV_APP_DIR` to override the apps directory. Set `ZSV_SHARED_DIR` alongside it to include another directory for shared sources.
- Set `ZSV_SCAN_DIRS` to replace the entire scan list. Separate directories with the system path delimiter (`:` on macOS/Linux and `;` on Windows).

To build the core shell with only the English locale asset, run the following after building the workspace libraries.

```sh
ZSV_ENGLISH_ONLY=true pnpm nx run zsv-core-shell:build
```
