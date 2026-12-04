browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "getPageInfo") {
    return Promise.resolve({ title: document.title, url: location.href });
  }
});
