import { aggregate, type NodocchiUser } from "./stats";
import type { ScoutResult } from "./types";

const API_BASE = "https://nodocchi.moe/api";
const TTL_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 100;
// 鳳凰卓の統計は補足なので、戦績が届いたあとはこれだけ待って、間に合わなければ先に戦績を見せる
const PHOENIX_GRACE_MS = 5_000;

// 履歴は1人で数MBになり Next.js の fetch キャッシュ上限（2MB）を超えるため、集計結果をメモリに持つ
const cache = new Map<string, { expires: number; value: Promise<ScoutResult> }>();

class NodocchiStatusError extends Error {}

async function getJsonOnce(path: string, timeoutMs: number, signal?: AbortSignal) {
  const res = await fetch(`${API_BASE}/${path}`, {
    cache: "no-store",
    signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(signal ? [signal] : [])]),
  });
  if (!res.ok) throw new NodocchiStatusError(`nodocchi が ${res.status} を返しました`);
  return res.json();
}

// 混雑時は初回だけ極端に遅いことがあり、取り直すとすぐ返る。拒否などの応答があった場合は繰り返さない。
// 2回分の合計が route.ts の maxDuration に収まるようにする
async function getJson(path: string, signal?: AbortSignal) {
  try {
    return await getJsonOnce(path, 20_000, signal);
  } catch (error) {
    if (error instanceof NodocchiStatusError || signal?.aborted) throw error;
    return getJsonOnce(path, 30_000, signal);
  }
}

async function load(name: string, me?: string): Promise<ScoutResult> {
  const q = encodeURIComponent(name);
  const giveUp = new AbortController();
  const phoenixRequest = getJson(`phoenix_status.php?username=${q}`, giveUp.signal).then(
    (value) => ({ value, failed: false }),
    () => ({ value: false as const, failed: true })
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const user: NodocchiUser | false = await getJson(`listuser.php?name=${q}`);
    timer = setTimeout(() => giveUp.abort(), PHOENIX_GRACE_MS);
    const phoenix = await phoenixRequest;
    return aggregate(name, user, phoenix.value, { me, phoenixFailed: phoenix.failed });
  } finally {
    clearTimeout(timer);
    giveUp.abort();
  }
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
