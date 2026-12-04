browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "run") {
    console.log("AutoForm: run", location.href);
  }
});
