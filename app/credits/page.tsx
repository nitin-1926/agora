import type { Metadata } from "next";
import Screen from "@/screens/credits";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Credits", robots: { index: false } };

export default async function Page() {
  await requireViewer("/credits");
  return <Screen />;
}
