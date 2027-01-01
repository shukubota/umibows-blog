import type { PlayerCount, ScoutTarget } from "./types";

const MAX_NAME_LENGTH = 32;
/** CPU戦の相手の名前。同名の戦績を引いても相手の情報にはならない */
const CPU_NAME = "COM";

export function isValidName(name: string): boolean {
  return name.length > 0 && name.length <= MAX_NAME_LENGTH && !/[\u0000-\u001f\u007f]/.test(name);
}

export interface ScoutRequest {
  players: PlayerCount;
  targets: ScoutTarget[];
  self?: ScoutTarget;
  /** self が画面から読み取っただけの値。誤読がありうるので保存しない */
  selfIsGuess?: boolean;
  /** 対局ごとに変わる値。同じ相手と続けて打っても取り直すために使う */
  gameId?: string;
}

function parseTarget(json: string): ScoutTarget | undefined {
  try {
    const [name, dan, rate] = JSON.parse(json);
    if (typeof name !== "string" || !isValidName(name)) return undefined;
    return {
      name,
      dan: typeof dan === "string" && dan ? dan.slice(0, 8) : undefined,
      rate: typeof rate === "number" && rate > 0 ? rate : undefined,
    };
  } catch {
    return undefined; // 壊れた要素は無視する
  }
}

const serializeTarget = (t: ScoutTarget) =>
  JSON.stringify([t.name, t.dan ?? "", Math.floor(t.rate ?? 0)]);

/** 拡張が渡す `#m=4&t=時刻&me=["自分","四段",1800]&p=["ID","七段",2100]&p=...` を読む */
export function parseHash(hash: string): ScoutRequest {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const me = params.get("me");
  return {
    players: params.get("m") === "3" ? 3 : 4,
    targets: params
      .getAll("p")
      .slice(0, 3)
      .map(parseTarget)
      .filter((t) => t !== undefined)
      .filter((t) => t.name !== CPU_NAME),
    self: me ? parseTarget(me) : undefined,
    selfIsGuess: params.get("guess") === "1" || undefined,
    gameId: params.get("t") ?? undefined,
  };
}

export function buildHash({ players, targets, self, selfIsGuess, gameId }: ScoutRequest): string {
  const params = new URLSearchParams({ m: String(players) });
  if (gameId) params.set("t", gameId);
  if (self) params.set("me", serializeTarget(self));
  if (self && selfIsGuess) params.set("guess", "1");
  for (const t of targets) params.append("p", serializeTarget(t));
  return `#${params}`;
}

/** 表示する自分のIDと、ブラウザに保存する値（保存しないなら undefined）を決める */
export function resolveSelf(
  { self, selfIsGuess }: ScoutRequest,
  saved: string | null
): { self?: ScoutTarget; save?: string } {
  if (self) return { self, save: selfIsGuess ? undefined : self.name };
  return { self: saved ? { name: saved } : undefined };
}
