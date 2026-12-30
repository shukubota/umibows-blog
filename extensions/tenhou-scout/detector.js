// 天鳳の受信メッセージから「対局が始まった」と「同卓者」を取り出す。
(() => {
  const DAN =
    "新人 9級 8級 7級 6級 5級 4級 3級 2級 1級 初段 二段 三段 四段 五段 六段 七段 八段 九段 十段 天鳳位".split(
      " "
    );

  function parsePlayers(un) {
    const names = [0, 1, 2, 3].map((i) => decodeURIComponent(un[`n${i}`] || ""));
    // 再接続の通知も UN で届くが、1人分の名前しか入っていない
    const count = names.filter(Boolean).length;
    if (count < 3) return null;
    const dan = String(un.dan || "").split(",");
    const rate = String(un.rate || "").split(",");
    const seats = names.map((name, i) => ({
      name,
      dan: dan[i] ? DAN[Number(dan[i])] || "" : "",
      rate: Number(rate[i]) || 0,
    }));
    const isRegistered = (p) => p.name && p.name !== "NoName";
    // n0 は自分
    const self = isRegistered(seats[0]) ? seats[0] : null;
    const opponents = seats.slice(1).filter(isRegistered);
    return { players: count === 3 ? 3 : 4, self, opponents };
  }

  function createDetector(onStart) {
    let table = null;
    let started = false;
    let watching = false;
    return (message) => {
      if (message.tag === "GO") {
        table = null;
        started = watching = false;
      } else if (message.tag === "KANSEN") {
        watching = true;
      } else if (message.tag === "UN") {
        table = parsePlayers(message) || table;
      } else if (message.tag === "TAIKYOKU" || message.tag === "SAIKAI") {
        started = true;
      }
      if (table && started && !watching) {
        const found = table;
        table = null;
        started = false;
        if (found.self || found.opponents.length) onStart(found);
      }
    };
  }

  globalThis.TenhouScout = { createDetector, parsePlayers };
})();
