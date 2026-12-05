import { fillForm } from "./fill";
import type { Profile } from "./types";

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "run") {
    chrome.storage.local.get("profile").then(async (items) => {
      const profile: Partial<Profile> = items.profile ?? {};
      const filled = await fillForm(profile);
      console.log(`AutoForm: filled ${filled.length} field(s):`, filled.map((f) => f.field).join(", "));
    });
  }
});
