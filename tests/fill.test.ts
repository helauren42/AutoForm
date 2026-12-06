// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fillForm } from "../src/fill";
import type { Profile } from "../src/types";

const profile: Profile = {
  title: "Mrs",
  firstName: "Ada",
  lastName: "Lovelace",
  birthDate: "1990-12-10",
  gender: "Female",
  email: "ada@example.com",
  phoneCode: "+33",
  phone: "612345678",
  address: "1 rue de Rivoli",
  city: "Paris",
  postalCode: "75001",
  country: "France",
  jobTitle: "Engineer",
  linkedin: "https://linkedin.com/in/ada",
  github: "https://github.com/ada",
  website: "https://ada.dev",
};

function load(name: string) {
  document.body.innerHTML = readFileSync(`tests/fixtures/${name}.html`, "utf8");
}

const $ = <T extends Element = HTMLInputElement>(sel: string) => document.querySelector(sel) as unknown as T;
const val = (sel: string) => $<HTMLInputElement>(sel).value;

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("autocomplete attributes", () => {
  it("fills fields from standard tokens regardless of name", async () => {
    load("autocomplete");
    await fillForm(profile);
    expect(val("[name=f1]")).toBe("Mrs");
    expect(val("[name=f2]")).toBe("Ada");
    expect(val("[name=f3]")).toBe("Lovelace");
    expect(val("[name=f4]")).toBe("ada@example.com");
    expect(val("[name=f5]")).toBe("+33 612345678");
    expect(val("[name=f6]")).toBe("1990-12-10");
    expect(val("[name=f7]")).toBe("1 rue de Rivoli");
    expect(val("[name=f8]")).toBe("Paris");
    expect(val("[name=f9]")).toBe("75001");
    expect(val("[name=f10]")).toBe("France");
    expect(val("[name=f11]")).toBe(""); // organization-title is deliberately not mapped
    expect(val("[name=f12]")).toBe("https://ada.dev");
    expect(val("[name=f13]")).toBe("Ada Lovelace");
  });
});

describe("sign-up form", () => {
  beforeEach(() => load("signup"));

  it("fills name and email from labels", async () => {
    await fillForm(profile);
    expect(val("#fname")).toBe("Ada");
    expect(val("#lname")).toBe("Lovelace");
    expect(val("#mail")).toBe("ada@example.com");
  });

  it("leaves username, passwords, checkboxes, hidden and search fields alone", async () => {
    expect((await fillForm(profile)).length).toBe(3);
    expect(val("#user")).toBe("");
    expect(val("#pw")).toBe("");
    expect(val("#pw2")).toBe("");
    expect($<HTMLInputElement>("[name=terms]").checked).toBe(false);
    expect(val("[name=csrf]")).toBe("abc");
    expect(val("[name=q]")).toBe("");
  });
});

describe("practice form", () => {
  beforeEach(() => {
    load("practice");
    document.documentElement.lang = "en-US";
  });
  afterEach(() => document.documentElement.removeAttribute("lang"));

  it("fills fields from camelCase ids and placeholders", async () => {
    await fillForm(profile);
    expect(val("#firstName")).toBe("Ada");
    expect(val("#lastName")).toBe("Lovelace");
    expect(val("#userEmail")).toBe("ada@example.com");
    expect(val("#dateOfBirthInput")).toBe("12/10/1990"); // US page: month first
    expect(val("#currentAddress")).toBe("1 rue de Rivoli");
    expect(val("#subjectsInput")).toBe("");
  });

  it("checks the matching gender radio only", async () => {
    await fillForm(profile);
    expect($<HTMLInputElement>("#gender-radio-1").checked).toBe(false);
    expect($<HTMLInputElement>("#gender-radio-2").checked).toBe(true);
    expect($<HTMLInputElement>("#gender-radio-3").checked).toBe(false);
  });

  it("puts only the national number in a phone box too short for the country code", async () => {
    await fillForm(profile);
    expect(val("#userNumber")).toBe("612345678");
  });
});

describe("French form", () => {
  beforeEach(() => load("french"));

  it("understands French labels", async () => {
    await fillForm(profile);
    expect(val("#prenom")).toBe("Ada");
    expect(val("#nom")).toBe("Lovelace");
    expect(val("#courriel")).toBe("ada@example.com");
    expect(val("#tel")).toBe("+33 612345678");
    expect(val("#adr")).toBe("1 rue de Rivoli");
    expect(val("#cp")).toBe("75001");
    expect(val("#ville")).toBe("Paris");
  });

  it("matches dropdown options by synonym and by text", async () => {
    await fillForm(profile);
    expect(val("#civ")).toBe("Mme");
    expect(val("#pays")).toBe("FR");
  });

  it("maps Mr to M.", async () => {
    await fillForm({ ...profile, title: "Mr" });
    expect(val("#civ")).toBe("M");
  });
});

describe("job application", () => {
  beforeEach(() => load("job"));

  it("fills full name, contact, separate country code and links", async () => {
    await fillForm(profile);
    expect(val("[name='applicant[name]']")).toBe("Ada Lovelace");
    expect(val("[name='applicant[email]']")).toBe("ada@example.com");
    expect(val("[name='applicant[phone_country]']")).toBe("+33");
    expect(val("[name='applicant[phone]']")).toBe("612345678");
    expect(val("[name='applicant[current_title]']")).toBe("Engineer");
    expect(val("[name='urls[LinkedIn]']")).toBe("https://linkedin.com/in/ada");
    expect(val("[name='urls[GitHub]']")).toBe("https://github.com/ada");
    expect(val("[name='urls[Portfolio]']")).toBe("https://ada.dev");
  });

  it("leaves company and free-text questions empty", async () => {
    await fillForm(profile);
    expect(val("[name='applicant[company]']")).toBe("");
    expect(val("[name=cover_letter]")).toBe("");
    expect(val("[name=source]")).toBe("");
  });
});

describe("general behaviour", () => {
  it("does not overwrite fields that already have a value", async () => {
    document.body.innerHTML = `<input id="e" type="email" value="keep@me.com">`;
    expect((await fillForm(profile)).length).toBe(0);
    expect(val("#e")).toBe("keep@me.com");
  });

  it("skips disabled and read-only fields", async () => {
    document.body.innerHTML = `<input id="a" type="email" disabled><input id="b" name="city" readonly>`;
    expect((await fillForm(profile)).length).toBe(0);
  });

  it("skips fields whose profile value is empty", async () => {
    document.body.innerHTML = `<input name="city">`;
    expect((await fillForm({ ...profile, city: "" })).length).toBe(0);
    expect((await fillForm({})).length).toBe(0);
  });

  it("fires input and change events so frameworks see the value", async () => {
    document.body.innerHTML = `<input name="first_name">`;
    const events: string[] = [];
    const el = $<HTMLInputElement>("input");
    el.addEventListener("input", () => events.push("input"));
    el.addEventListener("change", () => events.push("change"));
    await fillForm(profile);
    expect(events).toEqual(["input", "change"]);
  });

  it("does not pick a longer option that merely starts with the value", async () => {
    document.body.innerHTML = `<select name="title"><option value=""></option><option>Mrs</option></select>`;
    await fillForm({ title: "Mr" });
    expect(val("select")).toBe("");
  });

  it("matches a phone code inside option text but not a longer code", async () => {
    document.body.innerHTML = `<select name="country_code"><option value="">-</option><option value="a">Iceland (+354)</option><option value="b">US (+1)</option></select>`;
    await fillForm({ phoneCode: "+1", phone: "5551234" });
    expect(val("select")).toBe("b");
  });
});

/** Minimal react-select-like combobox: opens on pointerdown, filters on input, selects on option click. */
function makeCombobox(input: HTMLInputElement, choices: string[], onPick: (c: string) => void) {
  const listbox = document.createElement("div");
  listbox.id = `${input.id}-listbox`;
  listbox.setAttribute("role", "listbox");
  const render = () => {
    const q = input.value.toLowerCase();
    listbox.innerHTML = "";
    for (const c of choices.filter((c) => c.toLowerCase().includes(q))) {
      const o = document.createElement("div");
      o.setAttribute("role", "option");
      o.textContent = c;
      o.addEventListener("click", () => {
        onPick(c);
        input.value = "";
        listbox.remove();
        input.setAttribute("aria-expanded", "false");
      });
      listbox.append(o);
    }
  };
  const open = () => {
    if (!listbox.isConnected) document.body.append(listbox);
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-controls", listbox.id);
    render();
  };
  input.addEventListener("pointerdown", open);
  input.addEventListener("input", () => (listbox.isConnected ? render() : open()));
}

describe("custom widgets", { timeout: 20000 }, () => {
  beforeEach(() => load("widgets"));

  const removeComboboxes = () => document.querySelectorAll("[role=combobox]").forEach((e) => e.remove());

  it("uses the radio group's question, not the option labels", async () => {
    removeComboboxes();
    await fillForm(profile);
    expect($<HTMLInputElement>("#q-radio-1").checked).toBe(true);
    expect($<HTMLInputElement>("#q-radio-0").checked).toBe(false);
    expect($<HTMLInputElement>("#q-radio-2").checked).toBe(false);
  });

  it("reads aria-labelledby", async () => {
    removeComboboxes();
    await fillForm(profile);
    expect(val("#x1")).toBe("Paris");
  });

  it("opens a custom dropdown and clicks the matching option, using synonyms", async () => {
    let picked = "";
    makeCombobox($("#combo"), ["Man", "Woman", "Prefer not to say"], (c) => (picked = c));
    makeCombobox($("#country"), [], () => {});
    await fillForm(profile);
    expect(picked).toBe("Woman");
  });

  it("types to filter a long dropdown list when the value isn't visible at first", async () => {
    let picked = "";
    const countries = Array.from({ length: 300 }, (_, i) => `Country ${i}`);
    countries.push("France");
    makeCombobox($("#combo"), [], () => {});
    // Only shows options once the user types (like search-driven lists).
    makeCombobox($("#country"), countries, (c) => (picked = c));
    const input = $<HTMLInputElement>("#country");
    input.addEventListener("pointerdown", () => (document.getElementById("country-listbox")!.innerHTML = ""));
    await fillForm(profile);
    expect(picked).toBe("France");
  });

  it("clears its typing and closes the dropdown when nothing matches", async () => {
    makeCombobox($("#combo"), ["Man", "Woman"], () => {});
    makeCombobox($("#country"), ["Belgium", "Spain"], () => {});
    const filled = await fillForm(profile);
    expect(filled.map((f) => f.field)).not.toContain("country");
    expect(val("#country")).toBe("");
  });
});

describe("SAP-style form", () => {
  beforeEach(() => {
    load("sap");
    document.documentElement.lang = "fr-FR";
  });
  afterEach(() => document.documentElement.removeAttribute("lang"));

  it("ignores ids that mention both first and last name", async () => {
    await fillForm(profile);
    expect(val("[name=firstName]")).toBe("Ada");
    expect(val("[name=lastName]")).toBe("Lovelace");
  });

  it("fills the birth date in the page's format but not the place of birth", async () => {
    await fillForm(profile);
    expect(val("#dob")).toBe("10/12/1990");
    expect(val("#pob")).toBe("");
  });

  it("uses the format shown in the placeholder", async () => {
    await fillForm(profile);
    expect(val("#dob2")).toBe("10/12/1990");
    expect(val("#dob3")).toBe("10.12.1990");
  });

  it("leaves file name boxes alone", async () => {
    await fillForm(profile);
    expect(val("#__uploader0-fu_input-inner")).toBe("");
  });

  it("treats a 'first and last name' label as a full-name field", async () => {
    await fillForm(profile);
    expect(val("#both")).toBe("Ada Lovelace");
  });
});

describe("dropdowns identified by their options", () => {
  beforeEach(() => load("picker"));

  it("treats a select of Madame/Monsieur as the title, even when labelled 'Nom'", async () => {
    await fillForm(profile);
    expect(val("#salut")).toBe("1");
  });

  it("finds the profile country in a list written in another language", async () => {
    await fillForm(profile);
    expect(val("#land")).toBe("FR");
  });

  it("opens a non-input dropdown and picks from its options", async () => {
    const pick = $<HTMLDivElement>("#pick");
    pick.addEventListener("click", () => {
      const list = document.createElement("ul");
      list.id = "pick-list";
      list.setAttribute("role", "listbox");
      for (const t of ["Herr", "Frau", "Divers"]) {
        const li = document.createElement("li");
        li.setAttribute("role", "option");
        li.textContent = t;
        li.addEventListener("click", () => {
          pick.textContent = t;
          list.remove();
        });
        list.append(li);
      }
      document.body.append(list);
      pick.setAttribute("aria-controls", "pick-list");
    });
    await fillForm(profile);
    expect(pick.textContent).toBe("Frau");
  });
});

describe("lone 'Nom' field", () => {
  it("is the full name when the form has no first-name field", async () => {
    document.body.innerHTML = `<label for="n">Nom</label><input id="n"><label for="e">E-mail</label><input id="e">`;
    await fillForm(profile);
    expect(val("#n")).toBe("Ada Lovelace");
  });

  it("stays the last name next to a Prénom field", async () => {
    document.body.innerHTML = `<label for="p">Prénom</label><input id="p"><label for="n">Nom</label><input id="n">`;
    await fillForm(profile);
    expect(val("#n")).toBe("Lovelace");
  });
});
