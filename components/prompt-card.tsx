"use client";

import Link from "next/link";
import { Check, Copy, GitFork, Star } from "lucide-react";
import { PromptCover } from "@/components/prompt-cover";
import { QualityBadge } from "@/components/quality";
import { SaveToCollection } from "@/components/save-to-collection";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCopyPrompt, useStar } from "@/hooks/use-prompt-actions";
import { byline, formatCount, profileHref, typeLabel } from "@/lib/display";
import type { PromptCard as PromptCardData } from "@shared/types";

export function PromptCard({ prompt }: { prompt: PromptCardData }) {
  const star = useStar(prompt);
  const { copied, copy } = useCopyPrompt(prompt.id);

  return (
    <article className="relative flex flex-col overflow-hidden rounded-lg border bg-card transition-colors focus-within:border-foreground/40 hover:border-foreground/30">
      <PromptCover prompt={prompt} className="h-36 border-b" />
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex h-6 items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            {typeLabel(prompt.type)}
            {prompt.forkedFromId && (
              <>
                <span aria-hidden>·</span>
                <GitFork className="size-3 text-primary" aria-hidden />
                Fork
              </>
            )}
          </span>
          <QualityBadge score={prompt.qualityScore} />
        </div>
        <h3 className="font-medium leading-snug">
          <Link href={`/p/${prompt.id}`} className="after:absolute after:inset-0 focus-visible:ring-0 focus-visible:ring-offset-0">
            {prompt.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{prompt.description}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          {prompt.author ? (
            <Link
              href={profileHref(prompt.author)}
              className="relative flex min-w-0 items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <UserAvatar user={prompt.author} className="size-6" />
              <span className="truncate">{byline(prompt.author)}</span>
            </Link>
          ) : (
            <span />
          )}
          <div className="relative -mr-2 flex shrink-0 items-center">
            <Button size="icon" variant="ghost" onClick={copy} aria-label={copied ? "Copied" : `Copy ${prompt.title}`}>
              {copied ? <Check className="text-good" /> : <Copy />}
            </Button>
            <SaveToCollection promptId={prompt.id} compact />
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 px-2 tabular-nums"
              onClick={star.toggle}
              disabled={star.pending}
              aria-pressed={star.starred}
              aria-label={`Star ${prompt.title}, ${star.count} so far`}
            >
              <Star className={star.starred ? "fill-primary text-primary" : undefined} />
              {formatCount(star.count)}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function PromptGrid({ prompts }: { prompts: PromptCardData[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {prompts.map((prompt) => (
        <PromptCard key={prompt.id} prompt={prompt} />
      ))}
    </div>
  );
}

export function PromptGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-80 w-full" />
      ))}
    </div>
  );
}
