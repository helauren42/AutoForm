const form = document.getElementById("profile");
const statusEl = document.getElementById("status");

chrome.storage.local.get("profile").then(({ profile = {} }) => {
  for (const [key, value] of Object.entries(profile)) {
    if (form.elements[key]) form.elements[key].value = value;
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const profile = Object.fromEntries(new FormData(form));
  await chrome.storage.local.set({ profile });
  statusEl.textContent = "Saved";
  setTimeout(() => (statusEl.textContent = ""), 1500);
});
