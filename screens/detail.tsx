"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { PromptCard, PromptDetail } from "@shared/types";
import { Lineage } from "@/components/lineage";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { WithVariables } from "@/components/variables";
import { byline, displayName, formatCount, profileHref } from "@/lib/display";
import { cn } from "@/lib/utils";

const LONG = 1800;
const SCORE_WAIT_MS = 90_000;

const awaitingScore = (prompt: PromptDetail | undefined) =>
  prompt?.status === "published" &&
  prompt.qualityScore === null &&
  Date.now() - new Date(prompt.updatedAt).getTime() < SCORE_WAIT_MS;

function PromptBody({ content }: { content: string }) {
  const [source, setSource] = useState(false);
  const [open, setOpen] = useState(content.length <= LONG);

  return (
    <section className="mt-6 overflow-hidden rounded-lg border bg-card" aria-label="Prompt text">
      <div className="flex justify-end gap-1 border-b px-2 py-1.5">
        {[false, true].map((value) => (
          <Button
            key={String(value)}
            variant="ghost"
            size="sm"
            aria-pressed={source === value}
            className={cn("text-muted-foreground", source === value && "bg-accent text-foreground")}
            onClick={() => setSource(value)}
          >
            {value ? "Source" : "Formatted"}
          </Button>
        ))}
      </div>
      <div className={cn("p-5", !open && "max-h-[30rem] overflow-hidden [mask-image:linear-gradient(#000_80%,transparent)]")}>
        {source ? (
          <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed">
            <WithVariables text={content} />
          </pre>
        ) : (
          <Markdown>{content}</Markdown>
        )}
      </div>
      {content.length > LONG && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="h-10 w-full border-t text-sm font-medium hover:bg-accent focus-visible:ring-inset focus-visible:ring-offset-0"
        >
          {open ? "Show less" : "Show all"}
        </button>
      )}
    </section>
  );
}

function QualityReview({ prompt }: { prompt: PromptDetail }) {
  if (prompt.qualityScore === null) {
    return awaitingScore(prompt) ? (
      <section role="status">
        <h2 className="text-sm font-medium">Quality review</h2>
        <p className="mt-1 text-sm text-muted-foreground">Reading this prompt. The score shows up here in a few seconds.</p>
      </section>
    ) : null;
  }
  return (
    <section>
      <h2 className="text-sm font-medium">Quality review</h2>
      <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
        {Math.round(prompt.qualityScore)}
        <span className="text-base font-normal text-muted-foreground"> / 100</span>
      </p>
      {prompt.qualityScoreRationale && (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{prompt.qualityScoreRationale}</p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Scored by an AI model when it was published</p>
    </section>
  );
}

function LineagePanel({ prompt }: { prompt: PromptDetail }) {
  if (!prompt.parent && !prompt.origin && prompt.forks.length === 0) return null;
  const self = { id: prompt.id, title: prompt.title, author: prompt.author, current: true, forks: prompt.forks };
  const shown = prompt.forks.length;
  return (
    <section>
      <h2 className="text-sm font-medium">Lineage</h2>
      <Lineage item={prompt.parent ? { ...prompt.parent, forks: [self] } : self} />
      {prompt.origin && (
        <p className="text-xs text-muted-foreground">
          First written by{" "}
          <Link href={profileHref(prompt.origin)} className="text-foreground underline underline-offset-4">
            {byline(prompt.origin)}
          </Link>
        </p>
      )}
      {prompt.forkCount > shown && <p className="text-xs text-muted-foreground">Showing {shown} of {formatCount(prompt.forkCount)} forks</p>}
    </section>
  );
}

function MoreByAuthor({ prompt }: { prompt: PromptDetail }) {
  const { data } = useQuery<PromptCard[]>({ queryKey: [`/api/users/${prompt.userId}/prompts`] });
  const others = data?.filter((p) => p.id !== prompt.id).slice(0, 4) ?? [];
  if (others.length === 0) return null;
  return (
    <section>
      <h2 className="mb-1 text-sm font-medium">More by {displayName(prompt.author)}</h2>
      <ul>
        {others.map((other) => (
          <li key={other.id}>
            <Link href={`/p/${other.id}`} className="block py-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              {other.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}