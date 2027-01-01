// ページ側で動く。天鳳の WebSocket の受信を横から読むだけで、送信や書き換えはしない。
(() => {
  const TAGS = new Set(["GO", "UN", "TAIKYOKU", "SAIKAI", "KANSEN"]);
  window.WebSocket = new Proxy(window.WebSocket, {
    construct(target, args, newTarget) {
      const socket = Reflect.construct(target, args, newTarget);
      socket.addEventListener("message", (event) => {
        if (typeof event.data !== "string") return;
        try {
          const message = JSON.parse(event.data);
          if (TAGS.has(message?.tag)) {
            window.postMessage({ source: "tenhou-scout", message }, location.origin);
          }
        } catch {
          // JSON 以外は対象外
        }
      });
      return socket;
    },
  });
})();
