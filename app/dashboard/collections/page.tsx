import type { Metadata } from "next";
import Screen from "@/screens/dashboard-collections";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Collections", robots: { index: false } };

export default async function Page() {
  await requireViewer("/dashboard/collections");
  return <Screen />;
}
