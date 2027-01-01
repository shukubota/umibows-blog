"use client";

import { useEffect, useRef, useState } from "react";
import { readSeats } from "@/app/tenhou-scout/actions";
import { captureSeats, chooseScreen } from "@/lib/tenhou-scout/capture";
import { SEAT_LABELS, type SeatReading } from "@/lib/tenhou-scout/seats";

export default function TenhouScreenReader({
  onRead,
}: {
  /** 利用者に知らせることがあれば、その文を返す */
  onRead: (seats: SeatReading[]) => string | undefined;
}) {
  const streamRef = useRef<MediaStream | null>(null);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [crops, setCrops] = useState<string[]>([]);

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setSharing(false);
  };

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const choose = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMessage("このブラウザでは画面を選べません。ChromeかBraveで開いてください");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await chooseScreen();
    } catch (error) {
      const cancelled = error instanceof DOMException && error.name === "NotAllowedError";
      if (!cancelled) console.error(error);
      setMessage(cancelled ? "画面が選ばれませんでした" : "画面を取得できませんでした");
      return;
    }
    stop();
    streamRef.current = stream;
    stream.getVideoTracks()[0].addEventListener("ended", () => {
      if (streamRef.current === stream) stop();
    });
    setSharing(true);
    await read();
  };

  const read = async () => {
    if (!streamRef.current) return;
    setBusy(true);
    setMessage("");
    try {
      const images = await captureSeats(streamRef.current);
      setCrops(images);
      const result = await readSeats(images);
      if ("error" in result) {
        setMessage(result.error);
      } else if (result.seats.every((s) => !s.name)) {
        setMessage("対局者の名前が見つかりません。対局中の天鳳の画面を選んでください");
      } else {
        setMessage(onRead(result.seats) ?? "");
      }
    } catch (error) {
      console.error(error);
      setMessage("画面を読み取れませんでした");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3 rounded-lg border border-slate-700 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={sharing ? read : choose}
          disabled={busy}
          className="rounded bg-sky-700 px-4 py-2 font-semibold hover:bg-sky-600 disabled:opacity-50"
        >
          {busy ? "読み取り中…" : sharing ? "もう一度読み取る" : "天鳳の画面を選んで読み取る"}
        </button>
        {sharing && !busy && (
          <>
            <button onClick={choose} className="text-sm text-sky-300 underline">
              別の画面を選ぶ
            </button>
            <button onClick={stop} className="text-sm text-sky-300 underline">
              共有をやめる
            </button>
          </>
        )}
      </div>
      <p role="status" className="text-sm text-slate-300">
        {message || "対局中のタブを選ぶと、名札の周りだけをAIに渡してIDを読み取ります"}
      </p>
      {crops.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-slate-300">
            読み取りに使った画像（IDが違うときは下の入力欄で直せます）
          </summary>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {crops.map((src, i) => (
              <figure key={SEAT_LABELS[i]}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`${SEAT_LABELS[i]}の名札`} className="w-full rounded" />
                <figcaption className="text-xs text-slate-400">{SEAT_LABELS[i]}</figcaption>
              </figure>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
