const detect = globalThis.TenhouScout.createDetector((table) => {
  chrome.runtime.sendMessage({ type: "game-start", table });
});

window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== location.origin) return;
  if (event.data?.source === "tenhou-scout") detect(event.data.message);
});
