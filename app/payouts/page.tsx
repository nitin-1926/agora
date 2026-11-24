import type { Metadata } from "next";
import Screen from "@/screens/payouts";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Earnings", robots: { index: false } };

export default async function Page() {
  await requireViewer("/payouts");
  return <Screen />;
}
