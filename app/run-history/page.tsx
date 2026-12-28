import type { Metadata } from "next";
import Screen from "@/screens/run-history";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Run history", robots: { index: false } };

export default async function Page() {
  await requireViewer("/run-history");
  return <Screen />;
}
