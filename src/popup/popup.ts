document.getElementById("run")!.addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id !== undefined) await chrome.tabs.sendMessage(tab.id, { type: "run" });
  window.close();
});

document.getElementById("config")!.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
  window.close();
});
