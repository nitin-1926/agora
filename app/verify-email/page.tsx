import type { Metadata } from "next";
import { safeReturnTo } from "@/lib/navigation";
import Screen from "@/screens/verify-email";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false } };

type Props = { searchParams: Promise<{ returnTo?: string; email?: string }> };

export default async function Page({ searchParams }: Props) {
  const { returnTo, email } = await searchParams;
  return <Screen returnTo={safeReturnTo(returnTo)} email={typeof email === "string" ? email : ""} />;
}
