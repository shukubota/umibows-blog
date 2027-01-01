"use server";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import AnthropicVertex from "@anthropic-ai/vertex-sdk";
import { headers } from "next/headers";
import { z } from "zod";
import { canReadScreen } from "@/lib/tenhou-scout/access";
import { OllamaSetupError, readSeatsWithOllama } from "@/lib/tenhou-scout/ollama";
import type { SeatReading } from "@/lib/tenhou-scout/seats";

const MODEL = "claude-opus-5-6";
const MAX_IMAGE_LENGTH = 2_000_000;
const DATA_URL_PREFIX = "data:image/jpeg;base64,";
const SEATS = ["自分", "下家", "対面", "上家"];

const SeatSchema = z.object({ name: z.string(), dan: z.string(), rate: z.number() });
const ReadingSchema = z.object({
  self: SeatSchema,
  right: SeatSchema,
  across: SeatSchema,
  left: SeatSchema,
});

const PROMPT = `オンライン麻雀「天鳳」の対局画面から、4つの席の名札を切り出した画像です。
どの画像も、右下寄りにある正立した名札だけを読んでください。横向きや逆さの文字は別の席のものなので無視します。

名札は上から順に、レート（R1801 など。ないこともある）、大きな段位（三段、2級など）、小さなプレイヤー名です。
- name: プレイヤー名。検索に使うので、見えるとおりに1文字ずつ写す。大文字と小文字、全角と半角、l・I・1、O・0 を区別し、推測で実在の名前に直さない
- dan: 段位
- rate: R に続く数値。なければ 0
名札がない席や、天鳳の画面ではない場合は、name と dan を空文字、rate を 0 にしてください。`;

/** Claude を使えなければ null。OLLAMA_MODEL を指定したときは、キーがあってもローカルLLMを使う */
function createClient() {
  if (process.env.OLLAMA_MODEL) return null;
  if (process.env.ANTHROPIC_API_KEY) return new Anthropic();
  if (process.env.ANTHROPIC_VERTEX_PROJECT_ID) {
    return new AnthropicVertex({
      projectId: process.env.ANTHROPIC_VERTEX_PROJECT_ID,
      region: process.env.CLOUD_ML_REGION ?? "global",
    });
  }
  return null;
}

/** 自分・下家・対面・上家の順に切り出した名札の画像から、IDと段位を読み取る */
export async function readSeats(
  images: string[]
): Promise<{ seats: SeatReading[] } | { error: string }> {
  if (!canReadScreen((await headers()).get("authorization"))) {
    return { error: "この環境では画面の読み取りを使えません。IDを入力して調べてください" };
  }
  const valid =
    Array.isArray(images) &&
    images.length === SEATS.length &&
    images.every(
      (i) => typeof i === "string" && i.startsWith(DATA_URL_PREFIX) && i.length <= MAX_IMAGE_LENGTH
    );
  if (!valid) return { error: "画像を受け取れませんでした" };

  const client = createClient();

  try {
    if (!client) {
      const seats = await readSeatsWithOllama(images.map((i) => i.slice(DATA_URL_PREFIX.length)));
      return { seats: seats.map((s) => ({ ...s, name: s.name.trim() })) };
    }
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      messages: [
        {
          role: "user",
          content: [
            ...images.flatMap((image, i): Anthropic.ContentBlockParam[] => [
              { type: "text", text: `${SEATS[i]}:` },
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: "image/jpeg",
                  data: image.slice(DATA_URL_PREFIX.length),
                },
              },
            ]),
            { type: "text", text: PROMPT },
          ],
        },
      ],
      output_config: { effort: "low", format: zodOutputFormat(ReadingSchema) },
    });
    if (response.stop_reason !== "end_turn" || !response.parsed_output) {
      throw new Error(`読み取り結果なし: ${response.stop_reason}`);
    }
    const { self, right, across, left } = response.parsed_output;
    return {
      seats: [self, right, across, left].map((s) => ({ ...s, name: s.name.trim() })),
    };
  } catch (error) {
    console.error("tenhou-scout: 画面の読み取りに失敗", error);
    if (error instanceof OllamaSetupError) return { error: error.message };
    if (error instanceof Anthropic.AuthenticationError) {
      return { error: "Claude APIの認証に失敗しました" };
    }
    if (error instanceof Anthropic.RateLimitError) {
      return { error: "Claude APIが混み合っています。少し待ってから試してください" };
    }
    return { error: "画面を読み取れませんでした" };
  }
}
