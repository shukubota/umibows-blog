import type { Metadata } from "next";
import { headers } from "next/headers";
import TenhouScout from "@/components/TenhouScout";
import { canReadScreen } from "@/lib/tenhou-scout/access";

export const metadata: Metadata = {
  title: "天鳳 対局者スカウター | Umibows Blog",
  description: "天鳳の同卓者の段位・成績・直近の戦績をまとめて表示します",
};

export default async function TenhouScoutPage() {
  const authorization = (await headers()).get("authorization");
  return <TenhouScout canReadScreen={canReadScreen(authorization)} />;
}
