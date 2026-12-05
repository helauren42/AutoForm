import { GENDERS, TITLES, type Profile } from "../types";

const form = document.getElementById("profile") as HTMLFormElement;
const statusEl = document.getElementById("status")!;

function fillSelect(name: string, values: readonly string[]) {
  const select = form.elements.namedItem(name) as HTMLSelectElement;
  select.add(new Option("Select…", "", true, true));
  select.options[0].disabled = true;
  for (const v of values) select.add(new Option(v));
}
fillSelect("title", TITLES);
fillSelect("gender", GENDERS);

chrome.storage.local.get("profile").then((items) => {
  const profile: Partial<Profile> = items.profile ?? {};
  for (const [key, value] of Object.entries(profile)) {
    const field = form.elements.namedItem(key);
    if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = value;
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const profile = Object.fromEntries(new FormData(form)) as unknown as Profile;
  await chrome.storage.local.set({ profile });
  statusEl.textContent = "Saved";
  setTimeout(() => (statusEl.textContent = ""), 1500);
});
