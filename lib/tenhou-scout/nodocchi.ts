import { aggregate, type NodocchiUser } from "./stats";
import type { ScoutResult } from "./types";

const API_BASE = "https://nodocchi.moe/api";
const TTL_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 100;

// 履歴は1人で数MBになり Next.js の fetch キャッシュ上限（2MB）を超えるため、集計結果をメモリに持つ
const cache = new Map<string, { expires: number; value: Promise<ScoutResult> }>();

class NodocchiStatusError extends Error {}

async function getJsonOnce(path: string, timeoutMs: number) {
  const res = await fetch(`${API_BASE}/${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new NodocchiStatusError(`nodocchi が ${res.status} を返しました`);
  return res.json();
}

// 混雑時は初回だけ極端に遅いことがあり、取り直すとすぐ返る。拒否などの応答があった場合は繰り返さない。
// 2回分の合計が route.ts の maxDuration に収まるようにする
async function getJson(path: string) {
  try {
    return await getJsonOnce(path, 20_000);
  } catch (error) {
    if (error instanceof NodocchiStatusError) throw error;
    return getJsonOnce(path, 30_000);
  }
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
