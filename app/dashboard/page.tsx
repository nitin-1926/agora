import type { Metadata } from "next";
import Screen from "@/screens/dashboard";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Overview", robots: { index: false } };

export default async function Page() {
  await requireViewer("/dashboard");
  return <Screen />;
}
