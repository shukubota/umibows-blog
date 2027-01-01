import type { SeatReading } from "./seats";

// 手元の Ollama で動く小さなモデルに名札を読ませる。
// 複数枚を渡したり項目分けまで任せたりすると取り違えが増えるので、1枚ずつ書き写させて、仕分けはこちらで行う

const DEFAULT_HOST = "http://127.0.0.1:11434";
const DEFAULT_MODEL = "qwen3.5:4b";
const TIMEOUT_MS = 60_000;

const PROMPT = "画像の文字を、上から順に1行ずつそのまま書き写してください。説明は不要です。";

/** 書き写した行を レート・段位・名前 に分ける。名前は必ず段位の下にある */
export function parseNameplate(text: string): SeatReading {
  const seat: SeatReading = { name: "", dan: "", rate: 0 };
  for (const line of text.split("\n").map((l) => l.trim())) {
    if (seat.dan) {
      if (line) return { ...seat, name: line };
    } else if (/^R\s?\d{3,4}$/.test(line)) {
      seat.rate = Number(line.replace(/\D/g, ""));
    } else if (/^(新人|[1-9１-９]\s?級|[初二三四五六七八九十]\s?段|天鳳位?)$/.test(line)) {
      seat.dan = line.replace(/\s/g, "").normalize("NFKC");
    }
  }
  return seat;
}

/** 利用者がそのまま対処できる失敗 */
export class OllamaSetupError extends Error {}

async function readSeat(host: string, model: string, image: string): Promise<SeatReading> {
  let response: Response;
  try {
    response = await fetch(`${host}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        keep_alive: "30m",
        options: { temperature: 0, num_predict: 60, num_ctx: 4096 },
        messages: [{ role: "user", content: PROMPT, images: [image] }],
      }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new OllamaSetupError("ローカルLLMの応答が時間内に返りませんでした");
    }
    throw new OllamaSetupError(
      "読み取りに使うAIがありません。ollama serve を起動するか、ANTHROPIC_API_KEY を設定してください"
    );
  }
  if (response.status === 404) {
    throw new OllamaSetupError(`モデルがありません。ollama pull ${model} を実行してください`);
  }
  if (!response.ok) throw new Error(`Ollama ${response.status}: ${await response.text()}`);
  const { message } = (await response.json()) as { message: { content: string } };
  return parseNameplate(message.content);
}

export async function readSeatsWithOllama(images: string[]): Promise<SeatReading[]> {
  const host = process.env.OLLAMA_BASE_URL ?? DEFAULT_HOST;
  const model = process.env.OLLAMA_MODEL ?? DEFAULT_MODEL;
  const seats: SeatReading[] = [];
  for (const image of images) seats.push(await readSeat(host, model, image));
  return seats;
}
