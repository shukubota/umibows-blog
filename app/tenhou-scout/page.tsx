import type { Metadata } from "next";
import TenhouScout from "@/components/TenhouScout";

export const metadata: Metadata = {
  title: "天鳳 対局者スカウター | Umibows Blog",
  description: "天鳳の同卓者の段位・成績・直近の戦績をまとめて表示します",
};

export default function TenhouScoutPage() {
  return <TenhouScout />;
}
