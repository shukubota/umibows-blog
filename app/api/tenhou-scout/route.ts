import { NextRequest, NextResponse } from "next/server";
import { scoutPlayer } from "@/lib/tenhou-scout/nodocchi";
import { isValidName } from "@/lib/tenhou-scout/targets";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get("name")?.trim() ?? "";
  const me = request.nextUrl.searchParams.get("me")?.trim() || undefined;
  if (!isValidName(name) || (me && !isValidName(me))) {
    return NextResponse.json({ error: "IDが正しくありません" }, { status: 400 });
  }
  try {
    return NextResponse.json(await scoutPlayer(name, me));
  } catch (error) {
    console.error("tenhou-scout: nodocchi の取得に失敗", error);
    return NextResponse.json({ error: "nodocchiから取得できませんでした" }, { status: 502 });
  }
}
