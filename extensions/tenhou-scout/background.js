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

/** 開いてある戦績ウィンドウを更新する。閉じられていれば null */
async function updateWindow(url) {
  const { tabId } = await chrome.storage.session.get("tabId");
  if (tabId === undefined) return null;
  try {
    return await chrome.tabs.update(tabId, { url });
  } catch {
    return null;
  }
}

// 対局の邪魔をしないよう、ここでは窓を開かず、前面にも出さない
async function onGameStart(table) {
  await chrome.storage.session.set({ table });
  if (await updateWindow(await pageUrl(table))) return;
  await chrome.action.setBadgeText({ text: "NEW" });
}

async function openWindow() {
  const { table } = await chrome.storage.session.get("table");
  const url = await pageUrl(table ?? { players: 4, self: null, opponents: [] });
  await chrome.action.setBadgeText({ text: "" });
  const tab = await updateWindow(url);
  if (tab) {
    await chrome.windows.update(tab.windowId, { focused: true });
    return;
  }
  const win = await chrome.windows.create({ url, type: "popup", width: 460, height: 900 });
  await chrome.storage.session.set({ tabId: win.tabs[0].id });
}

chrome.action.onClicked.addListener(() => openWindow().catch(console.error));

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "game-start") onGameStart(message.table).catch(console.error);
});
