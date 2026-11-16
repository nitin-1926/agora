"use client";
import type { RankedOutput, RunScores } from "@shared/types";
import { Markdown } from "@/components/markdown";
import { ScoreBar } from "@/components/quality";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const MAX_PROMPTS = 5;
const MAX_MODELS = 4;

type Picked = { id: number; title: string };

type Result = {
  key: string;
  label: string;
  output: string;
  state: "running" | "done" | "failed";
  message?: string;
  /** Undefined until the review comes back; null when there isn't one. */
  scores?: RunScores | null;
  latencyMs?: number;
  cutOff?: boolean;
};

type RunEvent = {
  start?: string;
  label?: string;
  key?: string;
  content?: string;
  finish?: string;
  cutOff?: boolean;
  scored?: string;
  scores?: RunScores | null;
  latencyMs?: number;
  fail?: string;
  message?: string;
  done?: boolean;
  ranking?: RankedOutput[] | null;
  error?: string;
};

function applyEvent(results: Result[], event: RunEvent): Result[] {
  const update = (key: string, patch: (result: Result) => Partial<Result>) =>
    results.map((r) => (r.key === key ? { ...r, ...patch(r) } : r));
  if (event.start) {
    return [...results, { key: event.start, label: event.label ?? "", output: "", state: "running" }];
  }
  if (event.finish) return update(event.finish, () => ({ state: "done", latencyMs: event.latencyMs, cutOff: event.cutOff }));
  if (event.scored) return update(event.scored, () => ({ scores: event.scores }));
  if (event.fail) {
    const failed = { state: "failed", message: event.message } as const;
    return results.some((r) => r.key === event.fail)
      ? update(event.fail, () => failed)
      : [...results, { key: event.fail, label: "Not run", output: "", ...failed }];
  }
  if (event.key && event.content) return update(event.key, (r) => ({ output: r.output + event.content }));
  return results;
}

function ResultCard({ result, rank }: { result: Result; rank?: RankedOutput }) {
  return (
    <Card className={cn("min-w-0", rank?.rank === 1 && "border-primary")}>
      <div className="flex min-h-12 flex-wrap items-center gap-2 border-b px-4 py-2 text-sm">
        <h2 className="min-w-0 flex-1 truncate font-medium">{result.label}</h2>
        {rank && <Badge tone={rank.rank === 1 ? "good" : "neutral"}>{rank.rank === 1 ? "Ranked first" : `Ranked ${rank.rank}`}</Badge>}
        <span role="status" className="text-xs tabular-nums text-muted-foreground">
          {result.state === "running" ? "Writing…" : result.latencyMs ? `${(result.latencyMs / 1000).toFixed(1)}s` : ""}
        </span>
      </div>
      <div className="max-h-[32rem] overflow-y-auto px-4 py-3" tabIndex={0} aria-label={`Answer from ${result.label}`}>
        {result.output ? (
          <Markdown>{result.output}</Markdown>
        ) : (
          result.state === "running" && <p className="text-sm text-muted-foreground">Waiting for the first words…</p>
        )}
        {result.cutOff && <p className="mt-2 text-sm text-muted-foreground">Cut off at the length limit</p>}
        {result.state === "failed" && <p className="mt-2 text-sm text-destructive">{result.message}</p>}
      </div>
      {(result.scores || rank) && (
        <div className="space-y-4 border-t px-4 py-3">
          {result.scores && (
            <div className="grid grid-cols-3 gap-4">
              <ScoreBar label="Relevance" value={result.scores.relevance} />
              <ScoreBar label="Coherence" value={result.scores.coherence} />
              <ScoreBar label="Helpfulness" value={result.scores.helpfulness} />
            </div>
          )}
          {rank && (
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{Math.round(rank.overall)}/100.</span> {rank.reasoning}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}