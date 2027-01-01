"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import TenhouScreenReader from "@/components/TenhouScreenReader";
import { seatsToTargets, type SeatReading } from "@/lib/tenhou-scout/seats";
import { buildHash, isValidName, parseHash, resolveSelf } from "@/lib/tenhou-scout/targets";
import type {
  GroupStats,
  ModeStats,
  PlayerCount,
  ScoutResult,
  ScoutTarget,
} from "@/lib/tenhou-scout/types";

const SELF_STORAGE = "tenhou-scout:self";

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

const PLACE_STYLES = [
  "bg-amber-400 text-slate-950",
  "bg-sky-700 text-white",
  "bg-slate-600 text-white",
  "bg-rose-800 text-white",
];

// 三麻の3着はラスなので、四麻の4着と同じ色にする
const placeStyle = (place: number, players: PlayerCount) =>
  PLACE_STYLES[place === players ? 3 : place - 1];

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

const signed = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
const date = (seconds: number) => new Date(seconds * 1000).toLocaleDateString("ja-JP");

function GroupRow({ groups }: { groups: GroupStats[] }) {
  return groups.map((g) => (
    <tr key={g.label} className="border-t border-slate-700">
      <th className="py-1 text-left font-normal">{g.label}</th>
      <td className="text-right">{g.games.toLocaleString()}戦</td>
      <td className="text-right">{g.averagePlace.toFixed(2)}位</td>
    </tr>
  ));
}

function MoreStats({ stats }: { stats: ModeStats }) {
  const { phoenix } = stats;
  return (
    <details>
      <summary className="cursor-pointer text-sm text-slate-300">詳しい成績</summary>
      <div className="mt-2 space-y-3">
        <dl className="grid grid-cols-3 gap-x-3 gap-y-2">
          <Stat label="平均得点" value={signed(stats.averageScore)} />
          <Stat label="飛び率" value={`約${Math.round(stats.bustRate * 100)}%`} />
          <Stat label="最高R" value={stats.maxRate ? String(Math.floor(stats.maxRate)) : "—"} />
          {phoenix && (
            <>
              <Stat label="立直率" value={percent(phoenix.riichiRate)} />
              <Stat label="立直後の和了率" value={percent(phoenix.riichiSuccess)} />
              <Stat label="流局時聴牌率" value={percent(phoenix.drawTenpaiRate)} />
              <Stat label="平均和了点" value={Math.round(phoenix.averageWin).toLocaleString()} />
              <Stat label="平均放銃点" value={Math.round(phoenix.averageDealIn).toLocaleString()} />
              <Stat
                label="ツモ / ダマ"
                value={`${(phoenix.tsumoShare * 100).toFixed(0)} / ${(phoenix.damaShare * 100).toFixed(0)}%`}
              />
            </>
          )}
        </dl>
        <table className="w-full text-sm tabular-nums">
          <tbody>
            <GroupRow groups={stats.byTable} />
            <GroupRow groups={stats.byLength} />
          </tbody>
        </table>
        {stats.stableDan && (
          <p className="text-xs text-slate-400">安定段位は{stats.stableDan.tables}の成績から計算</p>
        )}
      </div>
    </details>
  );
}

function ModeDetail({
  stats,
  players,
  phoenixFailed,
}: {
  stats: ModeStats;
  players: PlayerCount;
  phoenixFailed: boolean;
}) {
  const { phoenix } = stats;
  return (
    <>
      {stats.tags.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {stats.tags.map((tag) => (
            <li key={tag} className="rounded bg-slate-700 px-2 py-0.5 text-sm">
              {tag}
            </li>
          ))}
        </ul>
      )}

      <dl className="grid grid-cols-3 gap-x-3 gap-y-2">
        <Stat label="対戦数" value={stats.games.toLocaleString()} />
        <Stat label="平均順位" value={stats.averagePlace.toFixed(2)} />
        <Stat label="安定段位" value={stats.stableDan ? stats.stableDan.value.toFixed(1) : "—"} />
        {phoenix && (
          <>
            <Stat label="和了率" value={percent(phoenix.winRate)} />
            <Stat label="放銃率" value={percent(phoenix.dealInRate)} />
            <Stat label="副露率" value={percent(phoenix.callRate)} />
          </>
        )}
      </dl>
      <p className="text-xs text-slate-400">
        {phoenix
          ? `和了・放銃・副露は鳳凰卓${phoenix.games.toLocaleString()}戦の値`
          : phoenixFailed
            ? "和了率・放銃率・副露率を取得できませんでした"
            : "鳳凰卓の記録がないため、和了率・放銃率・副露率・立直の信頼度は出せません"}
      </p>

      {stats.style.length > 0 && (
        <p className="rounded bg-slate-700 px-3 py-2 text-sm">{stats.style.join("。")}</p>
      )}

      {stats.riichi && (
        <div className="rounded bg-slate-700 px-3 py-2 text-sm">
          <p className="font-semibold">立直の信頼度：{stats.riichi.trust}（目安）</p>
          <p className="text-xs text-slate-300">{stats.riichi.comments.join("。")}</p>
        </div>
      )}

      {stats.headToHead && (
        <p className="rounded bg-slate-700 px-3 py-2 text-sm">
          あなたと{stats.headToHead.games}回同卓：あなたが上{stats.headToHead.myWins}回・下
          {stats.headToHead.games - stats.headToHead.myWins}回
          <span className="block text-xs text-slate-300">
            平均順位 あなた{stats.headToHead.myAveragePlace.toFixed(2)} / 相手
            {stats.headToHead.averagePlace.toFixed(2)}、前回 {date(stats.headToHead.lastPlayed)}
          </span>
        </p>
      )}

      <div>
        <div
          className="flex h-6 overflow-hidden rounded text-xs font-semibold"
          role="img"
          aria-label={stats.placeRates.map((r, i) => `${i + 1}位 ${percent(r)}`).join("、")}
        >
          {stats.placeRates.map((rate, i) => (
            <div
              key={i}
              style={{ width: `${rate * 100}%` }}
              className={`flex items-center justify-center overflow-hidden whitespace-nowrap ${placeStyle(i + 1, players)}`}
            >
              {rate >= 0.17 && `${i + 1}位 ${(rate * 100).toFixed(0)}%`}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm text-slate-300">
          直近{stats.recent.length}戦：平均{stats.recentAveragePlace.toFixed(2)}位
          <span className="ml-2 text-xs text-slate-400">左が最新</span>
        </h3>
        <ol className="mt-1 flex flex-wrap gap-1">
          {stats.recent.map((g, i) => (
            <li
              key={i}
              title={`${new Date(g.startTime * 1000).toLocaleString("ja-JP")} ${g.table}${g.length} ${g.score > 0 ? "+" : ""}${g.score}`}
              className={`flex h-6 w-6 items-center justify-center rounded text-sm font-semibold ${placeStyle(g.place, players)}`}
            >
              {g.place}
            </li>
          ))}
        </ol>
        <p className="mt-1 text-xs text-slate-400">
          最終対戦 {date(stats.recent[0].startTime)}・30日以内 {stats.gamesIn30Days}戦
          {stats.todayPlaces.length > 0 && `・今日 ${stats.todayPlaces.join("→")}位`}
        </p>
      </div>

      <MoreStats stats={stats} />
    </>
  );
}

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; result: ScoutResult };

function PlayerCard({
  target,
  players,
  me,
  isSelf = false,
}: {
  target: ScoutTarget;
  players: PlayerCount;
  me?: string;
  isSelf?: boolean;
}) {
  const { name } = target;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    const query = new URLSearchParams(me ? { name, me } : { name });
    fetch(`/api/tenhou-scout?${query}`, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setState({ status: "done", result: body });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState({ status: "error", message: "戦績を取得できませんでした" });
      });
    return () => controller.abort();
  }, [name, me, attempt]);

  const result = state.status === "done" ? state.result : null;
  const stats = result?.modes[players];
  const rate = target.rate ?? result?.rates[players];

  return (
    <article
      className={`space-y-3 rounded-lg border bg-slate-800 p-4 ${isSelf ? "border-sky-500" : "border-slate-700"}`}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-xl font-bold break-all">
          {name}
          {isSelf && <span className="ml-2 text-sm font-normal text-sky-300">自分</span>}
        </h2>
        <p className="font-semibold tabular-nums">
          {target.dan} {rate ? `R${Math.floor(rate)}` : ""}
        </p>
      </header>

      {state.status === "loading" && <p className="text-slate-400">読み込み中…</p>}
      {state.status === "error" && (
        <p role="alert">
          {state.message}
          <button className="ml-3 underline" onClick={() => setAttempt((n) => n + 1)}>
            再試行
          </button>
        </p>
      )}
      {result && !stats && (
        <p className="text-slate-400">
          {result.found
            ? `${players === 4 ? "四麻" : "三麻"}の段位戦の記録がありません`
            : "nodocchiに記録がありません"}
        </p>
      )}
      {result && stats && (
        <ModeDetail stats={stats} players={players} phoenixFailed={result.phoenixFailed} />
      )}
      {stats && result?.maybePreviousOwner && !isSelf && (
        <p className="text-sm text-amber-300">
          最後の段位戦から半年以上たっているため、同じIDを前に使っていた別人の戦績かもしれません
        </p>
      )}
      {result && result.excludedGames > 0 && (
        <p className="text-xs text-slate-400">
          半年以上の空白より前の{result.excludedGames.toLocaleString()}
          戦は、別人の可能性があるため除外
        </p>
      )}

      <a
        href={`https://nodocchi.moe/tenhoulog/index.html#!&name=${encodeURIComponent(name)}`}
        target="_blank"
        rel="noreferrer"
        className="inline-block text-sm text-sky-300 underline"
      >
        nodocchiで見る
      </a>
    </article>
  );
}

export default function TenhouScout({ canReadScreen }: { canReadScreen: boolean }) {
  const [players, setPlayers] = useState<PlayerCount>(4);
  const [targets, setTargets] = useState<ScoutTarget[]>([]);
  const [self, setSelf] = useState<ScoutTarget>();
  const [gameId, setGameId] = useState<string>();
  const [input, setInput] = useState("");
  const [selfInput, setSelfInput] = useState("");

  // 拡張は同じウィンドウの # 以降だけを書き換えて、次の対局を知らせてくる
  const readHash = useCallback(() => {
    const next = parseHash(window.location.hash);
    const { self: nextSelf, save } = resolveSelf(next, localStorage.getItem(SELF_STORAGE));
    if (save) localStorage.setItem(SELF_STORAGE, save);
    setPlayers(next.players);
    setTargets(next.targets.filter((t) => t.name !== nextSelf?.name));
    setSelf(nextSelf);
    setGameId(next.gameId);
    setInput(next.targets.map((t) => t.name).join("\n"));
    setSelfInput(nextSelf?.name ?? "");
  }, []);

  useEffect(() => {
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, [readHash]);

  const names = [...new Set(input.split("\n").map((s) => s.trim()))].filter(Boolean);
  const selfName = selfInput.trim();
  const canSearch =
    names.length + (selfName ? 1 : 0) > 0 &&
    names.length <= 3 &&
    [...names, ...(selfName ? [selfName] : [])].every(isValidName);

  const searchSeats = (seats: SeatReading[]) => {
    const saved = localStorage.getItem(SELF_STORAGE) ?? undefined;
    const { notice, ...request } = seatsToTargets(seats, saved);
    window.location.hash = buildHash({ ...request, gameId: String(Date.now()) });
    return notice;
  };

  const search = (event: FormEvent) => {
    event.preventDefault();
    if (!canSearch) return;
    if (!selfName) localStorage.removeItem(SELF_STORAGE);
    window.location.hash = buildHash({
      players,
      targets: names.map((name) => targets.find((t) => t.name === name) ?? { name }),
      self: selfName ? (self?.name === selfName ? self : { name: selfName }) : undefined,
      gameId: String(Date.now()),
    });
  };

  return (
    <main className="min-h-screen bg-slate-900 p-4 text-slate-100">
      <div className="mx-auto max-w-7xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">天鳳 対局者スカウター</h1>
          <div className="flex overflow-hidden rounded border border-slate-600">
            {([4, 3] as const).map((n) => (
              <button
                key={n}
                aria-pressed={players === n}
                onClick={() => setPlayers(n)}
                className={`px-4 py-1.5 ${players === n ? "bg-sky-700 font-semibold" : "hover:bg-slate-800"}`}
              >
                {n === 4 ? "四麻" : "三麻"}
              </button>
            ))}
          </div>
        </div>

        {canReadScreen && <TenhouScreenReader onRead={searchSeats} />}

        {(targets.length > 0 || self) && (
          <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
            {targets.map((t) => (
              <PlayerCard
                key={`${gameId}:${t.name}`}
                target={t}
                players={players}
                me={self?.name}
              />
            ))}
            {self && (
              <PlayerCard key={`${gameId}:${self.name}`} target={self} players={players} isSelf />
            )}
          </div>
        )}

        <details
          key={targets.length > 0 ? "found" : "empty"}
          open={targets.length === 0}
          className="rounded-lg border border-slate-700 p-4"
        >
          <summary className="cursor-pointer font-semibold">IDを入力して調べる</summary>
          <form onSubmit={search} className="mt-3 max-w-md space-y-3">
            <label htmlFor="self" className="block text-sm text-slate-300">
              自分のID（このブラウザに保存して、いつも表示します）
            </label>
            <input
              id="self"
              value={selfInput}
              onChange={(e) => setSelfInput(e.target.value)}
              className="w-full rounded border border-slate-600 bg-slate-800 p-2"
            />
            <label htmlFor="names" className="block text-sm text-slate-300">
              相手のID（1行に1人、3人まで）
            </label>
            <textarea
              id="names"
              rows={3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="w-full rounded border border-slate-600 bg-slate-800 p-2"
            />
            <button
              disabled={!canSearch}
              className="rounded bg-sky-700 px-4 py-2 font-semibold hover:bg-sky-600 disabled:opacity-50"
            >
              調べる
            </button>
          </form>
        </details>
      </div>
    </main>
  );
}
