# AutoForm

Browser extension for Firefox and Chrome that fills web forms (job applications, sign-ups, checkouts…) with your saved personal info.

## Usage

1. Click the AutoForm icon, then **Configure**, fill in your profile and **Save**.
2. On a page with a form, click the icon, then **Run**.

It fills empty fields only and never submits anything. Check the result and complete the rest yourself.

### What it fills

Title, first/last/full name, date of birth, gender, email, phone (with or without country code), address, city, postal code, country, job title, LinkedIn, GitHub, website.

It works with plain inputs, dropdowns, radio buttons, search-as-you-type dropdowns (react-select, UI5, web components), forms inside iframes and shadow DOM. Labels are understood in English, French and German.

Your profile is stored locally in the browser (`chrome.storage.local`) and is never sent anywhere.

## Install from source

Requires Node.js and make.

```sh
make build
```

- **Chrome:** `chrome://extensions` → enable Developer mode → **Load unpacked** → select `dist/`.
- **Firefox (121+):** `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → select `dist/manifest.json`.

After rebuilding, click reload on the extension. The saved profile is kept.

## Development

| Command | Does |
|---|---|
| `make build` | Bundle `src/` into `dist/` |
| `make watch` | Rebuild on change |
| `make check` | Type check |
| `make test` | Run tests (Vitest + jsdom, fixtures in `tests/fixtures/`) |
| `make zip` | Check, test, build, and zip to `web-ext-artifacts/` |
| `make clean` | Remove build output |

```
src/
  manifest.json
  background.ts
  content.ts        receives "run" from the popup, loads the profile, calls fillForm
  fill.ts           field detection and filling
  types.ts          Profile type
  popup/            Run / Configure buttons
  options/          profile settings page
  icons/
tests/
```

See [CHANGELOG.md](CHANGELOG.md) for changes.
