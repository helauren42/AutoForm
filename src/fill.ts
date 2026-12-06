import type { Profile } from "./types";

type Field = keyof Profile | "fullName" | "fullPhone";
type FillableElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const TEXT_INPUT_TYPES = new Set(["", "text", "email", "tel", "url", "date", "search"]);

// Standard autocomplete tokens: https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill
const AUTOCOMPLETE: Record<string, Field> = {
  "honorific-prefix": "title",
  "given-name": "firstName",
  "family-name": "lastName",
  name: "fullName",
  bday: "birthDate",
  sex: "gender",
  email: "email",
  tel: "fullPhone",
  "tel-national": "phone",
  "tel-country-code": "phoneCode",
  "street-address": "address",
  "address-line1": "address",
  "address-level2": "city",
  "postal-code": "postalCode",
  country: "country",
  "country-name": "country",
  url: "website",
};

// Checked in order against each hint (name, id, label...); first match wins.
// More specific patterns must come before broader ones (job title before title, phone code before phone/country).
// A null field means "recognised, but not something we fill".
const PATTERNS: [RegExp, Field | null][] = [
  [/\b(file|fichier|upload|attachment|pi[eè]ce jointe)\b/, null],
  [/\b(address ?(line)? ?2|apt|apartment|suite|unit)\b/, null],
  [/\b(user ?name|login|company|organi[sz]ation|business)\b/, null],
  [/\be ?mail\b/, "email"],
  [/\b(first|given|fore) ?name\b|\bfname\b|\bpr[eé]nom\b/, "firstName"],
  [/\b(last|family|sur) ?name\b|\blname\b|\bsurname\b|\bnom\b/, "lastName"],
  [/^(full ?)?name$|\bfull ?name\b|\byour name\b/, "fullName"],
  [/\b(job ?title|position|occupation|profession)\b/, "jobTitle"],
  [/\b(title|salutation|honorific)\b|\bcivilit/, "title"],
  [/\b(gender|sex)\b/, "gender"],
  [/\b(birth|dob|bday|birthday|naissance|geburtsdatum)\b/, "birthDate"],
  [/\b(place|city|country) of birth\b|\bbirth ?place\b|\blieu de naissance\b/, null],
  [/\b(country|dial|dialing|calling|phone) ?code\b/, "phoneCode"],
  [/\b(phone|mobile|tel|telephone|cell|t[eé]l[eé]phone)\b/, "fullPhone"],
  [/\b(zip|postal|post ?code|postcode|code postal)\b/, "postalCode"],
  [/\b(city|town|locality|ville)\b/, "city"],
  [/\bcountry\b|\bpays\b/, "country"],
  [/\blinked ?in\b/, "linkedin"],
  [/\bgit ?hub\b/, "github"],
  [/\b(website|portfolio|homepage|personal site|url)\b/, "website"],
  [/\b(address|street|adresse)\b/, "address"],
];

/** "first_name" / "firstName" / "First-Name" -> "first name" */
function normalize(s: string): string {
  return s
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_\-.:*\[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** The document or shadow root an element lives in (ids are only unique within it). */
function rootOf(el: Element): Document | ShadowRoot {
  return el.getRootNode() as Document | ShadowRoot;
}

function byId(near: Element, id: string): HTMLElement | null {
  return rootOf(near).getElementById(id) ?? document.getElementById(id);
}

function textOfIds(near: Element, ids: string | null): string {
  if (!ids) return "";
  return ids
    .split(/\s+/)
    .map((id) => byId(near, id)?.textContent ?? "")
    .join(" ");
}

/** querySelectorAll that also looks inside open shadow roots (web-component forms). */
function deepQueryAll<T extends Element>(root: ParentNode, selector: string): T[] {
  const out: T[] = [];
  const visit = (node: ParentNode) => {
    for (const el of node.querySelectorAll("*")) {
      if (el.matches(selector)) out.push(el as T);
      if (el.shadowRoot) visit(el.shadowRoot);
    }
  };
  visit(root);
  return out;
}

/** Parent element, stepping out of a shadow root to its host. */
function parentOf(el: Element): Element | null {
  return el.parentElement ?? ((el.getRootNode() as ShadowRoot).host || null);
}

/** The question a radio/checkbox group answers: legend, group aria label, or the group's own heading label. */
function groupLabel(el: HTMLInputElement): string {
  const group = el.closest("fieldset, [role=radiogroup], [role=group]");
  if (!group) return "";
  const aria = textOfIds(group, group.getAttribute("aria-labelledby")) || group.getAttribute("aria-label");
  if (aria) return aria;
  const legend = group.querySelector("legend");
  if (legend) return legend.textContent ?? "";
  // A label that isn't one of the options' own labels.
  const heading = Array.from(group.querySelectorAll("label")).find(
    (l) => !(l.control instanceof HTMLInputElement && (l.control.type === "radio" || l.control.type === "checkbox")),
  );
  return heading?.textContent ?? "";
}

function hints(el: HTMLElement): string[] {
  const isChoice = el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox");
  const own = "labels" in el ? (el as FillableElement).labels : null;
  // For radios/checkboxes the option's own label ("Mobile", "Yes") says nothing about the question.
  const labels = isChoice ? [groupLabel(el)] : Array.from(own ?? [], (l) => l.textContent ?? "");
  const raw = [
    el.getAttribute("name"),
    el.id,
    el.getAttribute("aria-label"),
    textOfIds(el, el.getAttribute("aria-labelledby")),
    el.getAttribute("placeholder"),
    ...labels,
  ];
  return raw.filter((s): s is string => !!s).map(normalize).filter(Boolean);
}

function detectField(el: FillableElement): Field | null {
  const ac = el.getAttribute("autocomplete")?.trim().split(/\s+/).pop();
  if (ac && AUTOCOMPLETE[ac]) return AUTOCOMPLETE[ac];

  if (el instanceof HTMLInputElement) {
    if (el.type === "email") return "email";
    if (el.type === "tel") return "fullPhone";
  }
  return detectFieldFromHints(el);
}

function detectFieldFromHints(el: HTMLElement): Field | null {
  // Each hint votes; the most specific pattern (earliest in PATTERNS) among the votes wins,
  // so label "Country code" beats name "phone" and "Date of birth" beats "...lieu de naissance".
  let best: number | null = null;
  for (const hint of hints(el)) {
    const vote = classifyHint(hint);
    if (vote !== null && (best === null || vote < best)) best = vote;
  }
  return best === null ? null : PATTERNS[best][1];
}

const FIRST = PATTERNS.findIndex(([, f]) => f === "firstName");
const LAST = PATTERNS.findIndex(([, f]) => f === "lastName");
const FULL = PATTERNS.findIndex(([, f]) => f === "fullName");

/**
 * Index in PATTERNS of what one hint describes, or null. A match inside a longer match counts as the
 * longer one ("country" inside "country code"). A hint naming two fields in separate words
 * ("phone_country", an id like "firstname_lastname-lastName") is ambiguous and ignored, except
 * first + last name together, which means a full-name field ("Prénom et nom").
 */
function classifyHint(hint: string): number | null {
  const matches: { index: number; start: number; end: number }[] = [];
  PATTERNS.forEach(([re], index) => {
    for (const m of hint.matchAll(new RegExp(re.source, re.flags + "g"))) {
      if (m[0]) matches.push({ index, start: m.index, end: m.index + m[0].length });
    }
  });
  const kept = matches.filter(
    (m) => !matches.some((o) => o !== m && o.start <= m.start && o.end >= m.end && o.end - o.start > m.end - m.start),
  );
  const fields = [...new Set(kept.map((m) => m.index))];
  if (fields.length === 1) return fields[0];
  if (fields.length === 2 && fields.includes(FIRST) && fields.includes(LAST)) return FULL;
  return null;
}

function valueFor(field: Field, p: Partial<Profile>, hasPhoneCodeField: boolean): string {
  switch (field) {
    case "fullName":
      return [p.firstName, p.lastName].filter(Boolean).join(" ");
    case "fullPhone":
      return hasPhoneCodeField ? (p.phone ?? "") : [p.phoneCode, p.phone].filter(Boolean).join(" ");
    default:
      return p[field] ?? "";
  }
}

const DAY_FIRST = /\b[dDjJtT]{1,2}([./\- ])[mM]{1,2}\1[yYaAjJ]{2,4}\b/;
const MONTH_FIRST = /\b[mM]{1,2}([./\- ])[dD]{1,2}\1[yY]{2,4}\b/;
const YEAR_FIRST = /\b[yYaAjJ]{4}([./\- ])[mM]{2}\1[dDjJtT]{2}\b/;

/**
 * Writes an ISO date (YYYY-MM-DD) the way a text date field expects it: the format shown in its
 * placeholder ("DD/MM/YYYY", "JJ/MM/AAAA", "TT.MM.JJJJ"), else the page language's usual format.
 */
function formatDate(iso: string, el: FillableElement): string {
  const [y, m, d] = iso.split("-");
  if (!d || (el instanceof HTMLInputElement && el.type === "date")) return iso;
  const shown = [el.getAttribute("placeholder"), el.getAttribute("title"), el.getAttribute("aria-description")].join(" ");
  let match: RegExpExecArray | null;
  if ((match = DAY_FIRST.exec(shown))) return [d, m, y].join(match[1]);
  if ((match = MONTH_FIRST.exec(shown))) return [m, d, y].join(match[1]);
  if ((match = YEAR_FIRST.exec(shown))) return [y, m, d].join(match[1]);

  const lang = (el.closest("[lang]")?.getAttribute("lang") || navigator.language || "").toLowerCase();
  if (/^en-(us|ph)\b/.test(lang) || lang === "en") return `${m}/${d}/${y}`;
  if (/^(de|pl|ru|fi|cs|sk|da|nb|no|tr|uk)\b/.test(lang)) return `${d}.${m}.${y}`;
  if (/^nl\b/.test(lang)) return `${d}-${m}-${y}`;
  if (/^(fr|es|it|pt|en|el|ro|ca|ar|he|id|vi)\b/.test(lang)) return `${d}/${m}/${y}`;
  return iso;
}

/** "Féminin." -> "feminin" */
const comparable = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9+]/g, "");

// Other ways forms spell the same choice, keyed by comparable(profile value).
const SYNONYMS: Record<string, string[]> = {
  mr: ["m", "monsieur", "herr", "sr", "sir"],
  mrs: ["mme", "madame", "frau", "sra"],
  ms: ["mme", "madame", "mlle", "miss", "frau"],
  dr: ["doctor", "docteur"],
  male: ["m", "man", "homme", "masculin", "mannlich"],
  female: ["f", "woman", "femme", "feminin", "weiblich"],
  nonbinary: ["other", "autre", "x", "diverse", "divers"],
};

// Option texts that give away what a dropdown is for, whatever its label says.
const TITLE_WORDS = new Set(["mr", "mrs", "ms", "miss", "mx", "dr", "m", "mme", "mlle", "monsieur", "madame", "herr", "frau", "sr", "sra"]);
const GENDER_WORDS = new Set(["male", "female", "man", "woman", "homme", "femme", "masculin", "feminin", "mannlich", "weiblich", "divers", "nonbinary"]);

/** "title" / "gender" when at least two option texts are typical titles / genders. */
function fieldFromOptions(texts: string[]): Field | null {
  const words = texts.map(comparable);
  if (words.filter((w) => TITLE_WORDS.has(w)).length >= 2) return "title";
  if (words.filter((w) => GENDER_WORDS.has(w)).length >= 2) return "gender";
  return null;
}

let countryNames: { code: string; names: string[] }[] | null = null;

/**
 * The same country written in other languages ("France" -> "Frankreich", "Francia", ...), from the
 * browser's own Intl.DisplayNames, since forms often list countries in their own language.
 */
function countryAlternatives(value: string): string[] {
  if (typeof Intl.DisplayNames !== "function") return [value];
  if (!countryNames) {
    const langs = [...new Set(["en", "fr", "de", "es", "it", "pt", "nl", document.documentElement.lang || "en"])];
    const displays = langs.map((l) => {
      try {
        return new Intl.DisplayNames([l], { type: "region", fallback: "none" });
      } catch {
        return null;
      }
    });
    countryNames = [];
    const A = 65;
    for (let i = 0; i < 26; i++) {
      for (let j = 0; j < 26; j++) {
        const code = String.fromCharCode(A + i, A + j);
        const names = displays.map((d) => d?.of(code)).filter((n): n is string => !!n);
        if (names.length) countryNames.push({ code, names });
      }
    }
  }
  const target = comparable(value);
  const hit = countryNames.find((c) => c.code.toLowerCase() === target || c.names.some((n) => comparable(n) === target));
  return hit ? [...new Set([value, ...hit.names])] : [value];
}

function alternatives(field: Field, value: string): string[] {
  return field === "country" ? countryAlternatives(value) : [value];
}

function candidates(value: string): string[] {
  const c = comparable(value);
  return [c, ...(SYNONYMS[c] ?? [])];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type Choice = { value: string; text: string };

/** "Île-de-France" -> "ile-de-france" */
const loose = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Index of the choice matching value, -1 if none: exact (or synonym) first, then a whole-word match
 * inside the text ("+33" in "France (+33)", not "mr" in "mrs"). Among word matches, one that also
 * mentions a `prefer` word wins ("Paris, France" over "Paris, Texas").
 */
function bestChoice(choices: Choice[], value: string, prefer: string[] = []): number {
  const cands = candidates(value);
  for (const c of cands) {
    const exact = choices.findIndex((o) => comparable(o.value) === c || comparable(o.text) === c);
    if (exact >= 0) return exact;
  }
  const words = [loose(value), ...cands.slice(1)].map(
    (w) => new RegExp(`(^|[^a-z0-9+])${escapeRegExp(w)}($|[^a-z0-9])`),
  );
  const matches = choices.map((o, i) => [i, loose(o.text)] as const).filter(([, t]) => words.some((w) => w.test(t)));
  if (!matches.length) return -1;
  const preferred = prefer.filter(Boolean).map(loose);
  const best = matches.find(([, t]) => preferred.some((p) => t.includes(p)));
  return (best ?? matches[0])[0];
}

function pickOption(select: HTMLSelectElement, values: string[]): string | null {
  const options = Array.from(select.options).filter((o) => !o.disabled);
  for (const value of values) {
    const i = bestChoice(options, value);
    if (i >= 0) return options[i].value;
  }
  return null;
}

/** Sets the value the way a user would, so frameworks like React notice the change. */
function setValue(el: FillableElement, value: string) {
  const proto = Object.getPrototypeOf(el);
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function fillRadio(radio: HTMLInputElement, value: string): boolean {
  const labelText = Array.from(radio.labels ?? [], (l) => l.textContent ?? "").join(" ");
  const ok = candidates(value);
  if (!ok.includes(comparable(radio.value)) && !ok.includes(comparable(labelText))) return false;
  if (radio.checked) return false;
  radio.click();
  return true;
}

const DIAL_HINT = /\b(code|dial|dialing|indicatif)\b/;
const DIAL_CODE = /\+\d{1,3}\b/;

/** A dropdown that picks a phone dial code: says so, or shows "+33"-style codes. */
function isDialPicker(picker: HTMLElement): boolean {
  if (hints(picker).some((h) => DIAL_HINT.test(h))) return true;
  if (picker instanceof HTMLSelectElement) return Array.from(picker.options).some((o) => DIAL_CODE.test(o.text));
  return DIAL_CODE.test(parentOf(picker)?.textContent ?? "");
}

/** Is there a dial-code dropdown right next to this phone field? */
function hasDialPicker(phone: FillableElement): boolean {
  let node: Element | null = phone;
  for (let i = 0; i < 3 && node; i++) {
    node = parentOf(node);
    if (!node) break;
    const pickers = deepQueryAll<FillableElement>(node, "select, input[role=combobox]").filter((p) => p !== phone);
    if (pickers.some(isDialPicker)) return true;
  }
  return false;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Full pointer + mouse sequence; custom dropdowns (react-select...) ignore a bare click(). */
function realClick(el: Element) {
  const r = el.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, button: 0, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
  const Pointer = typeof PointerEvent === "function" ? PointerEvent : MouseEvent;
  el.dispatchEvent(new Pointer("pointerdown", { ...init, pointerType: "mouse", isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mousedown", init));
  el.dispatchEvent(new Pointer("pointerup", { ...init, pointerType: "mouse", isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mouseup", init));
  el.dispatchEvent(new MouseEvent("click", init));
}

/** Types like a keyboard, character by character, replacing any autocompleted selection. */
async function typeText(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(input, "");
  input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
  for (const ch of text) {
    const key = { key: ch, bubbles: true, cancelable: true };
    input.dispatchEvent(new KeyboardEvent("keydown", key));
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    setter.call(input, input.value.slice(0, start) + ch + input.value.slice(end));
    input.setSelectionRange?.(start + 1, start + 1);
    input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: ch }));
    input.dispatchEvent(new KeyboardEvent("keyup", key));
    await wait(20);
  }
}

function isCombobox(el: FillableElement): el is HTMLInputElement {
  return el instanceof HTMLInputElement && el.getAttribute("role") === "combobox";
}

/** Options of a combobox's popup: the listbox it points to, else any visible option on the page. */
function comboOptions(owner: HTMLElement): HTMLElement[] {
  const ids = [owner.getAttribute("aria-controls"), owner.getAttribute("aria-owns")].filter(Boolean) as string[];
  const box = ids.map((id) => byId(owner, id)).find((b) => b && deepQueryAll(b, "[role=option]").length) ?? null;
  const options = deepQueryAll<HTMLElement>(box ?? document, "[role=option]");
  return options.filter((o) => o.getAttribute("aria-disabled") !== "true" && (box !== null || o.getClientRects().length > 0));
}

/** Text as displayed, following <slot>s into shadow DOM (web components render option text that way). */
function renderedText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (!(node instanceof Element) || node.tagName === "STYLE" || node.tagName === "SCRIPT") return "";
  if (node instanceof HTMLSlotElement) {
    const assigned = node.assignedNodes({ flatten: true });
    return (assigned.length ? assigned : Array.from(node.childNodes)).map(renderedText).join("");
  }
  return Array.from((node.shadowRoot ?? node).childNodes, renderedText).join(" ");
}

function optionText(o: HTMLElement): string {
  const text = (o.getAttribute("aria-label") || renderedText(o)).replace(/\s+/g, " ").trim();
  // Some components render their label twice (e.g. visible + screen-reader copy).
  const half = text.slice(0, (text.length - 1) / 2);
  return text === `${half} ${half}` ? half : text;
}

const toChoices = (options: HTMLElement[]): Choice[] =>
  options.map((o) => ({ value: o.dataset.value ?? "", text: optionText(o) }));

/** Waits until an option matching one of values shows up (search results can load from a server). */
async function waitForMatch(owner: HTMLElement, values: string[], prefer: string[], timeout: number) {
  for (let t = 0; ; t += 100) {
    const options = comboOptions(owner);
    const choices = toChoices(options);
    for (const value of values) {
      const i = bestChoice(choices, value, prefer);
      if (i >= 0) return options[i];
    }
    if (t >= timeout) return null;
    await wait(100);
  }
}

function closePopup(el: HTMLElement) {
  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  el.blur();
}

/** Opens a searchable dropdown, picks the option matching one of values (typing to filter) and clicks it. */
async function fillCombobox(input: HTMLInputElement, values: string[], prefer: string[]): Promise<boolean> {
  if (input.value) return false; // user is typing / already has text

  input.focus();
  realClick(input);
  let option = await waitForMatch(input, values, prefer, 400);
  // Long or search-driven lists: type to filter, trying each spelling (e.g. country names in other languages).
  const spellings = [...new Map(values.map((v) => [comparable(v), v])).values()].slice(0, 5);
  for (const [n, value] of spellings.entries()) {
    if (option) break;
    await typeText(input, value);
    // The first try may wait for server-side search; other spellings only filter a local list.
    option = await waitForMatch(input, [value], prefer, n === 0 ? 2500 : 500);
  }
  if (!option) {
    if (input.value) setValue(input, "");
    closePopup(input);
    return false;
  }
  realClick(option);
  await wait(50);
  if (document.activeElement === input) input.blur();
  return true;
}

/**
 * A dropdown that isn't an input (e.g. <div role="combobox">, as in SAP UI5): opens it, works out
 * what it is for (its options can say "title" or "gender" even when its label doesn't), picks.
 */
async function fillPicker(picker: HTMLElement, profile: Partial<Profile>): Promise<Field | null> {
  const hinted = detectFieldFromHints(picker);
  realClick(picker);
  await wait(300);
  const options = comboOptions(picker);
  const field = fieldFromOptions(toChoices(options).map((c) => c.text)) ?? hinted;
  const value = field ? valueFor(field, profile, true) : "";
  if (field && value) {
    const choices = toChoices(options);
    for (const v of alternatives(field, value)) {
      const i = bestChoice(choices, v, [profile.country ?? ""]);
      if (i >= 0) {
        realClick(options[i]);
        await wait(50);
        return field;
      }
    }
  }
  closePopup(picker);
  return null;
}

/** Already shows a choice (not a placeholder)? */
function pickerHasValue(picker: HTMLElement): boolean {
  const text = renderedText(picker).replace(/\s+/g, " ").trim();
  return text.length > 0 && !/^(select|choose|s[eé]lectionner|choisir|bitte w[aä]hlen|--)/i.test(text);
}

const EXPLICIT_LAST_NAME = /\b(last|family|sur) ?name\b|\blname\b|\bsurname\b|\bnom de famille\b/;

export type Filled = { field: Field; element: HTMLElement };

/** Fills empty form fields on the page from the profile. Returns what was filled. */
export async function fillForm(profile: Partial<Profile>, root: ParentNode = document): Promise<Filled[]> {
  const elements = deepQueryAll<FillableElement>(root, "input, textarea, select").filter(
    (el) => !el.disabled && !(el instanceof HTMLInputElement && el.readOnly),
  );

  const detected = elements.map((el) => {
    let field = detectField(el);
    // A select whose options are "M. / Mme" or "Male / Female" is a title / gender select, whatever its label.
    if (el instanceof HTMLSelectElement) field = fieldFromOptions(Array.from(el.options, (o) => o.text)) ?? field;
    return { el, field };
  });
  // French "Nom" means last name next to a "Prénom" field, but the whole name when it stands alone.
  if (!detected.some((d) => d.field === "firstName")) {
    for (const d of detected) {
      if (d.field === "lastName" && !hints(d.el).some((h) => EXPLICIT_LAST_NAME.test(h))) d.field = "fullName";
    }
  }
  const hasPhoneCodeField = detected.some((d) => d.field === "phoneCode");
  const prefer = profile.country ? countryAlternatives(profile.country) : [];

  const filled: Filled[] = [];
  for (const { el, field } of detected) {
    if (!field) continue;
    let value = valueFor(field, profile, hasPhoneCodeField || (field === "fullPhone" && hasDialPicker(el)));
    // A short phone box (e.g. maxlength=10) wants the national number only.
    if (field === "fullPhone" && "maxLength" in el && el.maxLength > 0 && value.length > el.maxLength) {
      value = profile.phone ?? "";
    }
    if (!value) continue;
    if (field === "birthDate") value = formatDate(value, el);

    if (el instanceof HTMLInputElement && el.type === "radio") {
      if (fillRadio(el, value)) filled.push({ field, element: el });
      continue;
    }
    if (el instanceof HTMLInputElement && !TEXT_INPUT_TYPES.has(el.type)) continue;

    if (isCombobox(el)) {
      // A city/address search lists places worldwide: prefer the one in the profile's country.
      if (await fillCombobox(el, alternatives(field, value), prefer)) filled.push({ field, element: el });
      continue;
    }
    if (el instanceof HTMLSelectElement) {
      const option = pickOption(el, alternatives(field, value));
      if (option === null || el.value === option) continue;
      setValue(el, option);
    } else {
      if (el.value) continue; // don't overwrite what's already there
      setValue(el, value);
    }
    filled.push({ field, element: el });
  }

  // Dropdowns that aren't inputs at all.
  const pickers = deepQueryAll<HTMLElement>(root, "[role=combobox]:not(input)").filter(
    (p) => p.getAttribute("aria-disabled") !== "true" && !p.querySelector("input") && !pickerHasValue(p),
  );
  for (const picker of pickers) {
    const field = await fillPicker(picker, profile);
    if (field) filled.push({ field, element: picker });
  }
  return filled;
}
