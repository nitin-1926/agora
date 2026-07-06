"use client";

import Link from "next/link";
import type { PromptCard } from "@shared/types";
import { LineageBranches, type LineageItem } from "@/components/lineage";
import { PromptCover } from "@/components/prompt-cover";
import { QualityBadge } from "@/components/quality";
import { UserAvatar } from "@/components/user-avatar";
import { byline, typeLabel } from "@/lib/display";

const HOW_IT_WORKS = [
  {
    title: "Run it before you copy it",
    text: "Fill in a prompt's variables and run it on Claude, Gemini or GPT models with your own API key, side by side, with each answer scored.",
  },
  {
    title: "Fork it with credit",
    text: "Change anyone's prompt in your own copy. The link back to the original author stays, however many forks deep it goes.",
  },
  {
    title: "See why it scored well",
    text: "Published prompts are reviewed for clarity and structure. The score comes with the reasons, so you know what to fix.",
  },
];

/** A real prompt from the library, cut in stone, with the real forks that grew from it. */
function LineagePreview({ root, forks }: { root: PromptCard; forks: PromptCard[] }) {
  const branch = (parentId: number): LineageItem[] =>
    forks.filter((f) => f.forkedFromId === parentId).map((f) => ({ ...f, forks: branch(f.id) }));

  return (
    <figure className="min-w-0">
      <Link
        href={`/p/${root.id}`}
        className="block overflow-hidden rounded-lg border bg-card transition-colors hover:border-foreground/30"
      >
        <PromptCover prompt={root} className="h-52 border-b px-6 pt-7 text-sm sm:h-60 sm:pt-6 sm:text-base" />
        <span className="flex items-center gap-3 p-4">
          <UserAvatar user={root.author} className="size-9" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{root.title}</span>
            <span className="block truncate text-sm text-muted-foreground">
              {typeLabel(root.type)} by {byline(root.author)}
            </span>
          </span>
          <QualityBadge score={root.qualityScore} />
        </span>
      </Link>
      <div className="pl-6">
        <LineageBranches items={branch(root.id)} />
      </div>
      <figcaption className="mt-2 pl-6 text-xs text-muted-foreground">
        Every fork leads back to {byline(root.author)}
      </figcaption>
    </figure>
  );
}