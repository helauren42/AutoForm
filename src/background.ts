chrome.runtime.onInstalled.addListener(() => {
  console.log("AutoForm installed");
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "ping") {
    sendResponse({ type: "pong", from: "background" });
  }
});
