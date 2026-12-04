document.getElementById("run").addEventListener("click", async () => {
  const out = document.getElementById("out");
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const info = await browser.tabs.sendMessage(tab.id, { type: "getPageInfo" });
    out.textContent = JSON.stringify(info, null, 2);
  } catch (e) {
    out.textContent = "Error: " + e.message;
  }
});
