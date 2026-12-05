const form = document.getElementById("profile") as HTMLFormElement;
const statusEl = document.getElementById("status")!;

chrome.storage.local.get("profile").then((items) => {
  const profile = (items.profile ?? {}) as Record<string, string>;
  for (const [key, value] of Object.entries(profile)) {
    const field = form.elements.namedItem(key);
    if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = value;
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const profile = Object.fromEntries(new FormData(form));
  await chrome.storage.local.set({ profile });
  statusEl.textContent = "Saved";
  setTimeout(() => (statusEl.textContent = ""), 1500);
});
