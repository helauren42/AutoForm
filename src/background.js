browser.runtime.onInstalled.addListener(() => {
  console.log("AutoForm installed");
});

browser.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === "ping") {
    return Promise.resolve({ type: "pong", from: "background" });
  }
});
