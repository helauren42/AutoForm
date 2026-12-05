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
const PATTERNS: [RegExp, Field | null][] = [
  [/\b(address ?(line)? ?2|apt|apartment|suite|unit)\b/, null],
  [/\b(user ?name|login|company|organi[sz]ation|business)\b/, null],
  [/\be ?mail\b/, "email"],
  [/\b(first|given|fore) ?name\b|\bfname\b|\bpr[eé]nom\b/, "firstName"],
  [/\b(last|family|sur) ?name\b|\blname\b|\bsurname\b|\bnom\b/, "lastName"],
  [/^(full ?)?name$|\bfull ?name\b|\byour name\b/, "fullName"],
  [/\b(job ?title|position|occupation|profession)\b/, "jobTitle"],
  [/\b(title|salutation|honorific)\b|\bcivilit/, "title"],
  [/\b(gender|sex)\b/, "gender"],
  [/\b(birth|dob|bday|birthday)\b/, "birthDate"],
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

function hints(el: FillableElement): string[] {
  const isChoice = el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox");
  // For radios/checkboxes the option's own label ("Mobile", "Yes") says nothing about the question.
  const labels = isChoice ? [groupLabel(el)] : Array.from(el.labels ?? [], (l) => l.textContent ?? "");
  const raw = [
    el.name,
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

  // Pattern-major: a specific pattern matching any hint (e.g. label "Country code")
  // beats a broader one matching an earlier hint (e.g. name "phone_country").
  const hs = hints(el);
  for (const [re, field] of PATTERNS) {
    if (hs.some((h) => re.test(h))) return field;
  }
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

/** "Féminin." -> "feminin" */
const comparable = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9+]/g, "");

// Other ways forms spell the same choice, keyed by comparable(profile value).
const SYNONYMS: Record<string, string[]> = {
  mr: ["m", "monsieur", "herr", "sr", "sir"],
  mrs: ["mme", "madame", "frau", "sra"],
  ms: ["mme", "madame", "mlle", "miss", "frau"],
  dr: ["doctor", "docteur"],
  male: ["m", "man", "homme", "masculin"],
  female: ["f", "woman", "femme", "feminin"],
  nonbinary: ["other", "autre", "x", "diverse"],
};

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

function pickOption(select: HTMLSelectElement, value: string): string | null {
  const options = Array.from(select.options).filter((o) => !o.disabled);
  const i = bestChoice(options, value);
  return i >= 0 ? options[i].value : null;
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
function isDialPicker(picker: FillableElement): boolean {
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

function isCombobox(el: FillableElement): el is HTMLInputElement {
  return el instanceof HTMLInputElement && el.getAttribute("role") === "combobox";
}

/** Options of a combobox's popup: the listbox it points to, else any visible option on the page. */
function comboOptions(input: HTMLInputElement): HTMLElement[] {
  const id = input.getAttribute("aria-controls") || input.getAttribute("aria-owns");
  const box = id ? byId(input, id) : null;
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

/** Waits until an option matching value shows up (search results can load from a server). */
async function waitForMatch(input: HTMLInputElement, value: string, prefer: string[], timeout: number) {
  for (let t = 0; ; t += 100) {
    const options = comboOptions(input);
    const i = bestChoice(toChoices(options), value, prefer);
    if (i >= 0 || t >= timeout) return i >= 0 ? options[i] : null;
    await wait(100);
  }
}

function closeCombobox(input: HTMLInputElement) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  input.blur();
}

/** Opens a custom dropdown, picks the option matching value (typing to filter if needed) and clicks it. */
async function fillCombobox(input: HTMLInputElement, value: string, prefer: string[]): Promise<boolean> {
  if (input.value) return false; // user is typing / already has text

  input.focus();
  realClick(input);
  let option = await waitForMatch(input, value, prefer, 400);
  if (!option) {
    // Long or search-driven lists: type to filter, then look again.
    setValue(input, value);
    option = await waitForMatch(input, value, prefer, 2500);
  }
  if (!option) {
    if (input.value) setValue(input, "");
    closeCombobox(input);
    return false;
  }
  realClick(option);
  await wait(50);
  if (document.activeElement === input) input.blur();
  return true;
}

export type Filled = { field: Field; element: FillableElement };

/** Fills empty form fields on the page from the profile. Returns what was filled. */
export async function fillForm(profile: Partial<Profile>, root: ParentNode = document): Promise<Filled[]> {
  const elements = deepQueryAll<FillableElement>(root, "input, textarea, select").filter(
    (el) => !el.disabled && !(el instanceof HTMLInputElement && el.readOnly),
  );

  const detected = elements.map((el) => ({ el, field: detectField(el) }));
  const hasPhoneCodeField = detected.some((d) => d.field === "phoneCode");

  const filled: Filled[] = [];
  for (const { el, field } of detected) {
    if (!field) continue;
    let value = valueFor(field, profile, hasPhoneCodeField || (field === "fullPhone" && hasDialPicker(el)));
    // A short phone box (e.g. maxlength=10) wants the national number only.
    if (field === "fullPhone" && "maxLength" in el && el.maxLength > 0 && value.length > el.maxLength) {
      value = profile.phone ?? "";
    }
    if (!value) continue;

    if (el instanceof HTMLInputElement && el.type === "radio") {
      if (fillRadio(el, value)) filled.push({ field, element: el });
      continue;
    }
    if (el instanceof HTMLInputElement && !TEXT_INPUT_TYPES.has(el.type)) continue;

    if (isCombobox(el)) {
      // A city/address search lists places worldwide: prefer the one in the profile's country.
      if (await fillCombobox(el, value, [profile.country ?? ""])) filled.push({ field, element: el });
      continue;
    }
    if (el instanceof HTMLSelectElement) {
      const option = pickOption(el, value);
      if (option === null || el.value === option) continue;
      setValue(el, option);
    } else {
      if (el.value) continue; // don't overwrite what's already there
      setValue(el, value);
    }
    filled.push({ field, element: el });
  }
  return filled;
}
