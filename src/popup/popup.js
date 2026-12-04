document.getElementById("run").addEventListener("click", async () => {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  await browser.tabs.sendMessage(tab.id, { type: "run" });
  window.close();
});

document.getElementById("config").addEventListener("click", () => {
  browser.runtime.openOptionsPage();
  window.close();
});
