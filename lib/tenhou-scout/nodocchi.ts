import { aggregate, type NodocchiUser } from "./stats";
import type { ScoutResult } from "./types";

const API_BASE = "https://nodocchi.moe/api";
const TTL_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 100;

// 履歴は1人で数MBになり Next.js の fetch キャッシュ上限（2MB）を超えるため、集計結果をメモリに持つ
const cache = new Map<string, { expires: number; value: Promise<ScoutResult> }>();

async function getJson(path: string) {
  const res = await fetch(`${API_BASE}/${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`nodocchi が ${res.status} を返しました`);
  return res.json();
}

async function load(name: string, me?: string): Promise<ScoutResult> {
  const q = encodeURIComponent(name);
  const [user, phoenix] = await Promise.allSettled([
    getJson(`listuser.php?name=${q}`),
    getJson(`phoenix_status.php?username=${q}`),
  ]);
  if (user.status === "rejected") throw user.reason;
  return aggregate(
    name,
    user.value as NodocchiUser | false,
    phoenix.status === "fulfilled" ? phoenix.value : false,
    { me, phoenixFailed: phoenix.status === "rejected" }
  );
}

export function scoutPlayer(name: string, me?: string): Promise<ScoutResult> {
  const key = JSON.stringify([name, me]);
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return hit.value;

  const value = load(name, me);
  cache.delete(key);
  cache.set(key, { expires: now + TTL_MS, value });
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  const forget = () => {
    if (cache.get(key)?.value === value) cache.delete(key);
  };
  // 失敗や一部欠けた結果は残さず、次の要求で取り直す
  value.then((r) => r.phoenixFailed && forget(), forget);
  return value;
}
