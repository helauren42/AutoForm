# Changelog

## [Unreleased]
- Run fills empty form fields from the saved profile: matches fields by autocomplete attribute, input type, name/id, placeholder and label (English and French)
- Fills full-name and full-phone fields, dropdowns (with synonyms like Mrs → Mme), and gender/title radio buttons
- Leaves filled, disabled, read-only, password, username and company fields alone
- Title and gender dropdowns on the settings page, built from the same lists as the Profile type
- Extension icons
- TypeScript sources built with esbuild; `make build`, `watch`, `check`, `test`, `zip`
- Tests for form filling against sample forms

## [0.1.0]
- Popup with Run and Configure buttons
- Settings page to store profile info (name, contact, address, job, links)
- Works in Firefox and Chrome
