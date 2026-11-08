import type { Metadata } from "next";
import Screen from "@/screens/keys";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "API keys", robots: { index: false } };

export default async function Page() {
  await requireViewer("/keys");
  return <Screen />;
}
