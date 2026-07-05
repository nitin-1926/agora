import Link from "next/link";
import { byline } from "@/lib/display";
import { cn } from "@/lib/utils";
import type { Author } from "@shared/types";

export type LineageItem = {
  id: number;
  title: string;
  author: Author | null;
  current?: boolean;
  forks?: LineageItem[];
};

/** One prompt and everything forked from it, joined by a line back to the original. */
export function Lineage({ item }: { item: LineageItem }) {
  const forks = item.forks ?? [];
  return (
    <>
      <div className="relative flex gap-3 py-3">
        {forks.length > 0 && <span aria-hidden className="absolute bottom-0 left-[5px] top-[22px] w-px bg-primary/60" />}
        <span
          aria-hidden
          className={cn(
            "relative mt-[5px] size-[11px] shrink-0 rounded-full border-2 border-primary",
            item.current ? "bg-primary" : "bg-card"
          )}
        />
        <div className="min-w-0 text-sm">
          {item.current ? (
            <p className="font-medium" aria-current="true">
              {item.title}
            </p>
          ) : (
            <Link href={`/p/${item.id}`} className="font-medium underline-offset-4 hover:underline">
              {item.title}
            </Link>
          )}
          <p className="text-xs text-muted-foreground">{byline(item.author)}</p>
        </div>
      </div>
      {forks.length > 0 && <LineageBranches items={forks} />}
    </>
  );
}