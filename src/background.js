browser.runtime.onInstalled.addListener(() => {
  console.log("AutoJob installed");
});

browser.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === "ping") {
    return Promise.resolve({ type: "pong", from: "background" });
  }
});
