"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PROVIDERS, type ProviderId } from "@shared/providers";
import type { RunHistoryItem, RunScores } from "@shared/types";
import { Markdown } from "@/components/markdown";
import { ScoreBar } from "@/components/quality";
import { plural, timeAgo } from "@/lib/display";

const LIMIT = 20;

function RunItem({ run, model }: { run: RunHistoryItem; model: string }) {
  const scores = run.scores as RunScores | null;
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-accent/60 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{run.promptTitle ?? (run.collectionId ? "Collection" : "Deleted prompt")}</span>
          <span className="block truncate text-sm text-muted-foreground">
            {model} · {run.userInput || "No message, prompt sent on its own"}
          </span>
        </span>
        <span className="shrink-0 text-right text-sm tabular-nums text-muted-foreground">
          <span className="block">{run.creditCost ? plural(run.creditCost, "credit") : PROVIDERS[run.provider as ProviderId]?.label}</span>
          <span className="block">{timeAgo(run.createdAt)}</span>
        </span>
      </summary>
      <div className="space-y-5 border-t px-4 py-4 sm:pl-11">
        {run.userInput && (
          <div>
            <h2 className="mb-1 text-sm font-medium">Message</h2>
            <p className="whitespace-pre-wrap break-words text-sm">{run.userInput}</p>
          </div>
        )}
        <div>
          <h2 className="mb-1 text-sm font-medium">Answer</h2>
          {run.output ? (
            <Markdown className="max-h-96 overflow-y-auto">{run.output}</Markdown>
          ) : (
            <p className="text-sm text-muted-foreground">The model didn&apos;t answer</p>
          )}
        </div>
        {scores && (
          <div className="grid max-w-md grid-cols-3 gap-4">
            <ScoreBar label="Relevance" value={scores.relevance} />
            <ScoreBar label="Coherence" value={scores.coherence} />
            <ScoreBar label="Helpfulness" value={scores.helpfulness} />
          </div>
        )}
        <p className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          {run.latencyMs > 0 && <span>{(run.latencyMs / 1000).toFixed(1)}s</span>}
          {run.tokenCount > 0 && <span>About {plural(run.tokenCount, "token")}</span>}
          {run.promptId && run.promptTitle && (
            <Link href={`/run?promptId=${run.promptId}`} className="text-foreground underline underline-offset-4">
              Run it again
            </Link>
          )}
        </p>
      </div>
    </details>
  );
}