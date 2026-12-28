import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">There&apos;s nothing at this address</h1>
      <p className="mt-2 text-muted-foreground">It may have been unpublished, or the link is wrong.</p>
      <Button asChild className="mt-6">
        <Link href="/explore">Browse the library</Link>
      </Button>
    </div>
  );
}
