# Webatrice Browser Theme Sync (Firefox Extension)

A tiny companion Firefox WebExtension that reads your active browser theme via `browser.theme.getCurrent()` and `browser.theme.onUpdated` and forwards those colors live to Webatrice — including dynamic themes driven by **Pywalfox**.

Because Firefox isolates WebExtension themes (`browser.theme.update()`) from regular web pages, this bridge lets Webatrice's **Browser** theme option stay in sync on any URL (local dev server, self-hosted instance, or hosted deployment).

## Privacy & Permissions

- Only requests the `theme` permission (and declares `data_collection_permissions.required: ["none"]`).
- Makes zero network requests and stores no data.
- On non-Webatrice pages, the content script stays completely dormant unless a page explicitly sends a `webatrice:browser-theme:request` handshake.

## Permanent Installation (Standard Firefox Release)

Standard Mozilla Firefox Release requires add-ons to be **signed by Mozilla** to stay permanently installed. You can get an automated Mozilla-signed `.xpi` for free in ~2 minutes via AMO's unlisted self-distribution channel (no public listing required).

### Option A: Web upload on AMO (fastest, no CLI keys needed)

1. Build the clean `.zip` package:
   ```bash
   ./extensions/firefox-browser-theme/build.sh
   ```
   This outputs `extensions/firefox-browser-theme/dist/webatrice-browser-theme-sync-<version>.zip`.
2. Sign in to [Mozilla Add-on Developer Hub](https://addons.mozilla.org/developers/addon/submit/distribution).
3. Select **On your own** (self-distribution / unlisted) and upload the `.zip`.
4. Mozilla automatically validates and signs the package in 1–2 minutes and gives you a `.xpi` download link.
5. Drag and drop the signed `.xpi` into Firefox (or open it with Firefox) and click **Add** — it is now permanently installed across restarts.

### Option B: CLI or GitHub Actions (`web-ext sign`)

1. Generate API credentials at https://addons.mozilla.org/developers/addon/api/key/ (JWT issuer + JWT secret).
2. Either run locally:
   ```bash
   npx --yes web-ext sign \
     --channel=unlisted \
     --source-dir extensions/firefox-browser-theme \
     --artifacts-dir extensions/firefox-browser-theme/dist \
     --ignore-files build.sh README.md "dist/**" \
     --api-key "$AMO_JWT_ISSUER" \
     --api-secret "$AMO_JWT_SECRET"
   ```
   Or add `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` as GitHub repository secrets and trigger the **Sign Firefox Extension** workflow (`.github/workflows/extension-sign.yml`) to publish the signed `.xpi` directly to a GitHub Release.

## Quick Temporary Load (Testing Only)

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…**
3. Select `extensions/firefox-browser-theme/manifest.json`.

## Enabling in Webatrice

Open Webatrice → **Settings → Appearance → Theme settings → Current theme → Browser**.
Whenever Pywalfox updates your Firefox theme (for example after changing your desktop wallpaper), Webatrice updates live automatically. Setting **Active theme palette** to **System** also follows your browser theme's light/dark polarity automatically.
