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

function hints(el: FillableElement): string[] {
  const labels = Array.from(el.labels ?? [], (l) => l.textContent ?? "");
  const raw = [el.name, el.id, el.getAttribute("aria-label"), el.getAttribute("placeholder"), ...labels];
  return raw.filter((s): s is string => !!s).map(normalize).filter(Boolean);
}

function detectField(el: FillableElement): Field | null {
  const ac = el.getAttribute("autocomplete")?.trim().split(/\s+/).pop();
  if (ac && AUTOCOMPLETE[ac]) return AUTOCOMPLETE[ac];

  if (el instanceof HTMLInputElement) {
    if (el.type === "email") return "email";
    if (el.type === "tel") return "fullPhone";
  }

  for (const hint of hints(el)) {
    for (const [re, field] of PATTERNS) {
      if (re.test(hint)) return field;
    }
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

const comparable = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]/g, "");

function pickOption(select: HTMLSelectElement, value: string): string | null {
  const target = comparable(value);
  const options = Array.from(select.options).filter((o) => !o.disabled);
  const exact = options.find((o) => comparable(o.value) === target || comparable(o.text) === target);
  if (exact) return exact.value;
  const partial = options.find((o) => comparable(o.text).includes(target));
  return partial ? partial.value : null;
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
  const target = comparable(value);
  const labelText = Array.from(radio.labels ?? [], (l) => l.textContent ?? "").join(" ");
  if (comparable(radio.value) !== target && comparable(labelText) !== target) return false;
  if (radio.checked) return false;
  radio.click();
  return true;
}

/** Fills empty form fields on the page from the profile. Returns how many fields were filled. */
export function fillForm(profile: Partial<Profile>, root: ParentNode = document): number {
  const elements = Array.from(root.querySelectorAll<FillableElement>("input, textarea, select")).filter(
    (el) => !el.disabled && !(el instanceof HTMLInputElement && el.readOnly),
  );

  const detected = elements.map((el) => ({ el, field: detectField(el) }));
  const hasPhoneCodeField = detected.some((d) => d.field === "phoneCode");

  let filled = 0;
  for (const { el, field } of detected) {
    if (!field) continue;
    const value = valueFor(field, profile, hasPhoneCodeField);
    if (!value) continue;

    if (el instanceof HTMLInputElement && el.type === "radio") {
      if (fillRadio(el, value)) filled++;
      continue;
    }
    if (el instanceof HTMLInputElement && !TEXT_INPUT_TYPES.has(el.type)) continue;

    if (el instanceof HTMLSelectElement) {
      const option = pickOption(el, value);
      if (option === null || el.value === option) continue;
      setValue(el, option);
    } else {
      if (el.value) continue; // don't overwrite what's already there
      setValue(el, value);
    }
    filled++;
  }
  return filled;
}
