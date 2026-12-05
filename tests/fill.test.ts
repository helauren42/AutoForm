// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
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
  it("fills fields from standard tokens regardless of name", () => {
    load("autocomplete");
    fillForm(profile);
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

  it("fills name and email from labels", () => {
    fillForm(profile);
    expect(val("#fname")).toBe("Ada");
    expect(val("#lname")).toBe("Lovelace");
    expect(val("#mail")).toBe("ada@example.com");
  });

  it("leaves username, passwords, checkboxes, hidden and search fields alone", () => {
    expect(fillForm(profile)).toBe(3);
    expect(val("#user")).toBe("");
    expect(val("#pw")).toBe("");
    expect(val("#pw2")).toBe("");
    expect($<HTMLInputElement>("[name=terms]").checked).toBe(false);
    expect(val("[name=csrf]")).toBe("abc");
    expect(val("[name=q]")).toBe("");
  });
});

describe("practice form", () => {
  beforeEach(() => load("practice"));

  it("fills fields from camelCase ids and placeholders", () => {
    fillForm(profile);
    expect(val("#firstName")).toBe("Ada");
    expect(val("#lastName")).toBe("Lovelace");
    expect(val("#userEmail")).toBe("ada@example.com");
    expect(val("#dateOfBirthInput")).toBe("1990-12-10");
    expect(val("#currentAddress")).toBe("1 rue de Rivoli");
    expect(val("#subjectsInput")).toBe("");
  });

  it("checks the matching gender radio only", () => {
    fillForm(profile);
    expect($<HTMLInputElement>("#gender-radio-1").checked).toBe(false);
    expect($<HTMLInputElement>("#gender-radio-2").checked).toBe(true);
    expect($<HTMLInputElement>("#gender-radio-3").checked).toBe(false);
  });

  it("puts only the national number in a phone box too short for the country code", () => {
    fillForm(profile);
    expect(val("#userNumber")).toBe("612345678");
  });
});

describe("French form", () => {
  beforeEach(() => load("french"));

  it("understands French labels", () => {
    fillForm(profile);
    expect(val("#prenom")).toBe("Ada");
    expect(val("#nom")).toBe("Lovelace");
    expect(val("#courriel")).toBe("ada@example.com");
    expect(val("#tel")).toBe("+33 612345678");
    expect(val("#adr")).toBe("1 rue de Rivoli");
    expect(val("#cp")).toBe("75001");
    expect(val("#ville")).toBe("Paris");
  });

  it("matches dropdown options by synonym and by text", () => {
    fillForm(profile);
    expect(val("#civ")).toBe("Mme");
    expect(val("#pays")).toBe("FR");
  });

  it("maps Mr to M.", () => {
    fillForm({ ...profile, title: "Mr" });
    expect(val("#civ")).toBe("M");
  });
});

describe("job application", () => {
  beforeEach(() => load("job"));

  it("fills full name, contact, separate country code and links", () => {
    fillForm(profile);
    expect(val("[name='applicant[name]']")).toBe("Ada Lovelace");
    expect(val("[name='applicant[email]']")).toBe("ada@example.com");
    expect(val("[name='applicant[phone_country]']")).toBe("+33");
    expect(val("[name='applicant[phone]']")).toBe("612345678");
    expect(val("[name='applicant[current_title]']")).toBe("Engineer");
    expect(val("[name='urls[LinkedIn]']")).toBe("https://linkedin.com/in/ada");
    expect(val("[name='urls[GitHub]']")).toBe("https://github.com/ada");
    expect(val("[name='urls[Portfolio]']")).toBe("https://ada.dev");
  });

  it("leaves company and free-text questions empty", () => {
    fillForm(profile);
    expect(val("[name='applicant[company]']")).toBe("");
    expect(val("[name=cover_letter]")).toBe("");
    expect(val("[name=source]")).toBe("");
  });
});

describe("general behaviour", () => {
  it("does not overwrite fields that already have a value", () => {
    document.body.innerHTML = `<input id="e" type="email" value="keep@me.com">`;
    expect(fillForm(profile)).toBe(0);
    expect(val("#e")).toBe("keep@me.com");
  });

  it("skips disabled and read-only fields", () => {
    document.body.innerHTML = `<input id="a" type="email" disabled><input id="b" name="city" readonly>`;
    expect(fillForm(profile)).toBe(0);
  });

  it("skips fields whose profile value is empty", () => {
    document.body.innerHTML = `<input name="city">`;
    expect(fillForm({ ...profile, city: "" })).toBe(0);
    expect(fillForm({})).toBe(0);
  });

  it("fires input and change events so frameworks see the value", () => {
    document.body.innerHTML = `<input name="first_name">`;
    const events: string[] = [];
    const el = $<HTMLInputElement>("input");
    el.addEventListener("input", () => events.push("input"));
    el.addEventListener("change", () => events.push("change"));
    fillForm(profile);
    expect(events).toEqual(["input", "change"]);
  });

  it("does not pick a longer option that merely starts with the value", () => {
    document.body.innerHTML = `<select name="title"><option value=""></option><option>Mrs</option></select>`;
    fillForm({ title: "Mr" });
    expect(val("select")).toBe("");
  });

  it("matches a phone code inside option text but not a longer code", () => {
    document.body.innerHTML = `<select name="country_code"><option value="">-</option><option value="a">Iceland (+354)</option><option value="b">US (+1)</option></select>`;
    fillForm({ phoneCode: "+1", phone: "5551234" });
    expect(val("select")).toBe("b");
  });
});
