import type { Metadata } from "next";
import Screen from "@/screens/dashboard-prompts";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Your prompts", robots: { index: false } };

export default async function Page() {
  await requireViewer("/dashboard/prompts");
  return <Screen />;
}
