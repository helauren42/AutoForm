import { fillForm } from "./fill";
import type { Profile } from "./types";

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "run") {
    chrome.storage.local.get("profile").then((items) => {
      const profile: Partial<Profile> = items.profile ?? {};
      const count = fillForm(profile);
      console.log(`AutoForm: filled ${count} field(s) on`, location.href);
    });
  }
});
