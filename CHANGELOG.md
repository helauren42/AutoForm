# Changelog

## [Unreleased]
- Run fills empty form fields from the saved profile: matches fields by autocomplete attribute, input type, name/id, placeholder and label (English and French)
- Fills full-name and full-phone fields, dropdowns (with synonyms like Mrs → Mme), and gender/title radio buttons
- Leaves filled, disabled, read-only, password, username and company fields alone
- Title and gender dropdowns on the settings page, built from the same lists as the Profile type
- Extension icons
- TypeScript sources built with esbuild; `make build`, `watch`, `check`, `test`, `zip`
- Tests for form filling against sample forms
- Works inside iframes (embedded application forms like Ashby, iCIMS, SAP) and web components (shadow DOM, e.g. SmartRecruiters)
- Custom dropdowns (react-select, UI5, web components): opens them, types to search, picks the matching option; city search prefers results in the profile's country
- Country names matched in other languages (France / Frankreich / Francia...)
- Title / gender dropdowns recognised from their options even when mislabelled
- Phone number without the country code when the form has its own dial-code picker
- Birth date written in the field's or page's date format (10/12/1990, 12/10/1990, 10.12.1990)
- Radio groups labelled by their question (fieldset legend / heading)
- Smarter field detection: ignores ambiguous ids, place of birth and file name boxes; a lone French "Nom" is the full name

## [0.1.0]
- Popup with Run and Configure buttons
- Settings page to store profile info (name, contact, address, job, links)
- Works in Firefox and Chrome
