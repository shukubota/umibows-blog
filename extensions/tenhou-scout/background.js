const DEFAULT_BASE_URL = "http://localhost:3000";

const serialize = (p) => JSON.stringify([p.name, p.dan, Math.floor(p.rate)]);

async function pageUrl({ players, self, opponents }) {
  const { baseUrl = DEFAULT_BASE_URL } = await chrome.storage.local.get("baseUrl");
  const params = new URLSearchParams({ m: String(players), t: String(Date.now()) });
  if (self) params.set("me", serialize(self));
  for (const p of opponents) params.append("p", serialize(p));
  // IDは # 以降に入れ、ページを開くときのアクセスログに残さない
  return `${baseUrl}/tenhou-scout#${params}`;
}

async function show(table) {
  const url = await pageUrl(table);
  const { tabId } = await chrome.storage.session.get("tabId");
  if (tabId !== undefined) {
    try {
      await chrome.tabs.update(tabId, { url });
      return;
    } catch {
      // 前のウィンドウは閉じられている
    }
  }
  // 打牌の邪魔をしないよう、フォーカスは天鳳に残す
  const win = await chrome.windows.create({
    url,
    type: "popup",
    focused: false,
    width: 460,
    height: 900,
  });
  await chrome.storage.session.set({ tabId: win.tabs[0].id });
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "game-start") show(message.table).catch(console.error);
});
