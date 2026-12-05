# Webatrice Browser Theme Sync (Firefox Extension)

A tiny companion Firefox WebExtension that reads your active browser theme via `browser.theme.getCurrent()` and `browser.theme.onUpdated` and forwards those colors live to Webatrice — including dynamic themes driven by **Pywalfox**.

Because Firefox isolates WebExtension themes (`browser.theme.update()`) from regular web pages, this bridge lets Webatrice's **Browser** theme option stay in sync on any URL (local dev server, self-hosted instance, or hosted deployment).

## Privacy & Permissions

- Only requests the `theme` permission.
- Makes zero network requests and stores no data.
- On non-Webatrice pages, the content script stays completely dormant unless a page explicitly sends a `webatrice:browser-theme:request` handshake.

## Quick Setup (Temporary Load)

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…**
3. Select `extensions/firefox-browser-theme/manifest.json`.
4. Open Webatrice → **Settings → Appearance → Theme settings → Current theme → Browser**.

Whenever Pywalfox updates your Firefox theme (for example after changing your desktop wallpaper), Webatrice updates live automatically. Setting **Active theme palette** to **System** also follows your browser theme's light/dark polarity automatically.

## Packaging for Permanent Install

Firefox requires add-ons to be signed for permanent installation in standard release builds (or you can set `xpinstall.signatures.required = false` in Firefox Developer Edition / Nightly / LibreWolf / Zen).

Package an `.xpi` archive from this folder:

```bash
cd extensions/firefox-browser-theme
zip -r ../webatrice-browser-theme-sync.xpi manifest.json background.js content.js icon.svg
```

Or use Mozilla's `web-ext` CLI to build and self-sign an unlisted `.xpi` via AMO:

```bash
npx web-ext build --source-dir extensions/firefox-browser-theme
```
