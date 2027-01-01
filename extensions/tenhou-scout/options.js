const input = document.getElementById("base-url");
const status = document.getElementById("status");

chrome.storage.local.get("baseUrl").then(({ baseUrl = "http://localhost:3000" }) => {
  input.value = baseUrl;
});

document.getElementById("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const url = new URL(input.value);
  if (!/^https?:$/.test(url.protocol)) {
    status.textContent = "http または https のURLを入れてください";
    return;
  }
  await chrome.storage.local.set({ baseUrl: url.origin });
  input.value = url.origin;
  status.textContent = "保存しました";
});
