"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { PromptCard, RankedOutput, RunScores } from "@shared/types";
import { Markdown } from "@/components/markdown";
import { ScoreBar } from "@/components/quality";
import { Loaded, RowsSkeleton } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { byline } from "@/lib/display";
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

function PromptPicker({ exclude, onPick }: { exclude: number[]; onPick: (prompt: PromptCard) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const own = useQuery<PromptCard[]>({ queryKey: ["/api/dashboard/prompts"], enabled: open });
  const library = useQuery<PromptCard[]>({ queryKey: ["/api/feed", { q, limit: 12 }], enabled: open });
  const available = (list: PromptCard[] = []) => list.filter((p) => !exclude.includes(p.id));
  const mine = available(own.data).filter((p) => p.title.toLowerCase().includes(q.toLowerCase())).slice(0, 5);
  const others = available(library.data).filter((p) => !mine.some((m) => m.id === p.id));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="mt-1.5 w-full">
          <Plus />
          Add a prompt
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[22rem] max-w-[calc(100vw-2rem)] p-2">
        <Input type="search" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Search prompts" aria-label="Search prompts" />
        <div className="mt-2 max-h-72 overflow-y-auto">
          <Loaded query={library} skeleton={<RowsSkeleton rows={4} className="h-9" />}>
            {() =>
              mine.length + others.length === 0 ? (
                <p className="px-2 py-4 text-center text-sm text-muted-foreground">Nothing matches</p>
              ) : (
                [
                  { label: "Yours", list: mine },
                  { label: "Library", list: others },
                ].map(
                  ({ label, list }) =>
                    list.length > 0 && (
                      <div key={label}>
                        <p className="px-2 pb-1 pt-2 text-xs text-muted-foreground">{label}</p>
                        <ul>
                          {list.map((p) => (
                            <li key={p.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  onPick(p);
                                  setOpen(false);
                                  setText("");
                                }}
                                className="block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:ring-inset focus-visible:ring-offset-0"
                              >
                                <span className="block truncate">{p.title}</span>
                                <span className="block truncate text-xs text-muted-foreground">{byline(p.author)}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                )
              )
            }
          </Loaded>
        </div>
      </PopoverContent>
    </Popover>
  );
}