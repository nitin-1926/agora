"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueries, useQuery } from "@tanstack/react-query";
import { FolderOpen, Play, Plus, Square, X } from "lucide-react";
import { REVIEW_COST } from "@shared/economy";
import { PROVIDERS, PROVIDER_IDS } from "@shared/providers";
import type { ModelInfo, PromptCard, PromptDetail, RankedOutput, RunScores, SavedKey } from "@shared/types";
import { extractVariables } from "@shared/variables";
import { Markdown } from "@/components/markdown";
import { ScoreBar } from "@/components/quality";
import { EmptyState, Loaded, Page, PageTitle, RowsSkeleton } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { byline, plural } from "@/lib/display";
import { refresh } from "@/lib/queryClient";
import { postSSE } from "@/lib/streaming";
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

export default function RunScreen({ prompt, collection }: { prompt?: Picked; collection?: { id: number; name: string } }) {
  const [prompts, setPrompts] = useState<Picked[]>(prompt ? [prompt] : []);
  const [chosenModels, setChosenModels] = useState<string[]>();
  const [values, setValues] = useState<Record<string, string>>({});
  const [userInput, setUserInput] = useState("");
  const [wantsReview, setWantsReview] = useState(true);
  const [results, setResults] = useState<Result[]>([]);
  const [ranking, setRanking] = useState<RankedOutput[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const models = useQuery<ModelInfo[]>({ queryKey: ["/api/models"] });
  const keys = useQuery<SavedKey[]>({ queryKey: ["/api/keys"] });
  const { data: credits } = useQuery<{ balance: number }>({ queryKey: ["/api/credits/balance"] });
  const details = useQueries({
    queries: prompts.map(({ id }) => ({ queryKey: [`/api/prompts/${id}`] })),
  }) as { data?: PromptDetail; isError: boolean }[];
  const variables = [...new Set(details.flatMap((d) => extractVariables(d.data?.content ?? "")))];

  // Several prompts share one model; one prompt or a collection can go to several.
  const oneModel = prompts.length > 1;
  const runnable = models.data?.filter((m) => keys.data?.some((k) => k.provider === m.provider)) ?? [];
  const picked = (chosenModels ?? runnable.slice(0, 1).map((m) => m.key)).filter((key) => runnable.some((m) => m.key === key));
  const modelKeys = oneModel ? picked.slice(0, 1) : picked;
  const canReview = credits === undefined || credits.balance >= REVIEW_COST;
  const review = wantsReview && canReview;
  const missing = variables.filter((name) => !values[name]?.trim());
  const blocker =
    !collection && prompts.length === 0
      ? "Add a prompt to run"
      : modelKeys.length === 0
        ? keys.data?.length === 0
          ? "Add an API key first"
          : "Pick a model"
        : details.some((d) => d.isError)
          ? "A prompt didn't load"
        : details.some((d) => !d.data)
          ? "Loading the prompt…"
        : missing.length > 0
          ? `Fill in ${missing.join(", ")}`
          : collection && !userInput.trim()
            ? "Write a message for the collection"
            : null;

  function toggleModel(key: string) {
    if (oneModel) setChosenModels([key]);
    else setChosenModels(picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key].slice(0, MAX_MODELS));
  }

  async function run() {
    const abort = new AbortController();
    running.current = abort;
    setIsRunning(true);
    setResults([]);
    setRanking(null);
    setError(null);
    let finished = false;
    try {
      const body = {
        promptIds: prompts.map((p) => p.id),
        collectionId: collection?.id,
        models: modelKeys,
        userInput,
        review,
        variables: Object.fromEntries(variables.map((name) => [name, values[name] ?? ""])),
      };
      for await (const event of postSSE<RunEvent>("/api/run", body, abort.signal)) {
        if (event.error) throw new Error(event.error);
        if (event.done) {
          finished = true;
          setRanking(event.ranking ?? null);
        } else setResults((current) => applyEvent(current, event));
      }
      if (!finished) throw new Error("The connection dropped. Finished answers are in your run history.");
    } catch (err) {
      if (!abort.signal.aborted) setError((err as Error).message);
    } finally {
      setResults((current) =>
        current.map((r) => (r.state === "running" ? { ...r, state: "failed", message: "Stopped before it finished" } : r))
      );
      setIsRunning(false);
      refresh("/api/credits", "/api/runs", "/api/dashboard");
    }
  }

  return (
    <Page>
      <PageTitle hint="Compare up to five prompts on one model, or one prompt across several models">Playground</PageTitle>
      <div className="grid gap-8 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
        >
          {collection ? (
            <div>
              <p className="mb-1.5 text-sm font-medium">Collection</p>
              <p className="flex h-10 items-center gap-2 rounded-md border bg-card px-3 text-sm">
                <FolderOpen className="size-4 text-primary" aria-hidden />
                <span className="truncate">{collection.name}</span>
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">Every prompt in it is sent along as context</p>
            </div>
          ) : (
            <div>
              <p className="mb-1.5 text-sm font-medium">Prompts</p>
              <ul className="space-y-1.5">
                {prompts.map((p) => (
                  <li key={p.id} className="flex h-10 items-center gap-2 rounded-md border bg-card pl-3 pr-1 text-sm">
                    <Link href={`/p/${p.id}`} className="flex-1 truncate underline-offset-4 hover:underline">
                      {p.title}
                    </Link>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      disabled={isRunning}
                      aria-label={`Remove ${p.title}`}
                      onClick={() => setPrompts(prompts.filter((other) => other.id !== p.id))}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
              {prompts.length < MAX_PROMPTS && (
                <PromptPicker
                  exclude={prompts.map((p) => p.id)}
                  onPick={(p) => setPrompts([...prompts, { id: p.id, title: p.title }])}
                />
              )}
            </div>
          )}

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{oneModel ? "Model" : "Models"}</legend>
            <Loaded query={models} skeleton={<RowsSkeleton rows={4} className="h-9" />}>
              {(all) => (
                <Loaded query={keys} skeleton={<RowsSkeleton rows={4} className="h-9" />}>
                  {(saved) => (
                    <div className="divide-y rounded-md border bg-card">
                      {PROVIDER_IDS.map((provider) => {
                        const own = all.filter((m) => m.provider === provider);
                        const { label } = PROVIDERS[provider];
                        return saved.some((k) => k.provider === provider) ? (
                          own.map((model) => (
                            <label key={model.key} className="flex h-10 cursor-pointer items-center gap-3 px-3 text-sm hover:bg-accent/60">
                              <input
                                type={oneModel ? "radio" : "checkbox"}
                                name="model"
                                checked={modelKeys.includes(model.key)}
                                disabled={!oneModel && !modelKeys.includes(model.key) && modelKeys.length >= MAX_MODELS}
                                onChange={() => toggleModel(model.key)}
                                className="size-4 accent-primary"
                              />
                              <span className="flex-1">{model.label}</span>
                            </label>
                          ))
                        ) : (
                          <div key={provider} className="flex min-h-10 items-center gap-3 px-3 py-2 text-sm text-muted-foreground">
                            <span className="flex-1">{plural(own.length, `${label} model`)}</span>
                            <Link href="/keys" className="font-medium text-foreground underline underline-offset-4">
                              Add {label} key
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Loaded>
              )}
            </Loaded>
            <p className="mt-1.5 text-xs text-muted-foreground">Runs use your own API keys, and each provider bills you directly</p>
          </fieldset>

          {variables.map((name) => (
            <Field key={name} label={name}>
              {(p) => (
                <Textarea
                  {...p}
                  rows={1}
                  maxLength={5000}
                  className="min-h-9 resize-y"
                  value={Object.hasOwn(values, name) ? values[name] : ""}
                  onChange={(e) => setValues({ ...values, [name]: e.target.value })}
                />
              )}
            </Field>
          ))}

          <Field label="Message" hint={collection ? undefined : "Leave it empty to send the prompt on its own"}>
            {(p) => (
              <Textarea {...p} rows={4} maxLength={10_000} value={userInput} onChange={(e) => setUserInput(e.target.value)} />
            )}
          </Field>

          <div className="text-sm">
            <label className={cn("flex items-center gap-3", canReview ? "cursor-pointer" : "text-muted-foreground")}>
              <input
                type="checkbox"
                checked={review}
                disabled={!canReview || isRunning}
                onChange={(e) => setWantsReview(e.target.checked)}
                className="size-4 accent-primary"
              />
              <span className="flex-1">Score and rank the answers</span>
              <span className="text-xs tabular-nums text-muted-foreground">{plural(REVIEW_COST, "credit")}</span>
            </label>
            {!canReview && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                You&apos;re out of credits. You can still run without scores, or{" "}
                <Link href="/credits" className="font-medium text-foreground underline underline-offset-4">
                  get more
                </Link>
                .
              </p>
            )}
          </div>

          {isRunning ? (
            <Button type="button" variant="outline" className="w-full" onClick={() => running.current?.abort()}>
              <Square />
              Stop
            </Button>
          ) : (
            <Button type="submit" className="w-full" disabled={!!blocker}>
              <Play />
              {blocker ?? "Run"}
            </Button>
          )}
        </form>

        <section aria-label="Answers" className="min-w-0">
          {error && (
            <p role="alert" className="mb-4 rounded-md border border-destructive/40 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {results.length === 0 && !error ? (
            isRunning ? (
              <RowsSkeleton rows={1} className="h-64" />
            ) : (
              <EmptyState title="Answers appear here">
                Each one streams in as it&apos;s written. With a review, answers are scored, and two or more are ranked against
                each other.
              </EmptyState>
            )
          ) : (
            <div className={cn("grid items-start gap-4", results.length > 1 && "xl:grid-cols-2")}>
              {results.map((result) => (
                <ResultCard key={result.key} result={result} rank={ranking?.find((r) => r.key === result.key)} />
              ))}
            </div>
          )}
        </section>
      </div>
    </Page>
  );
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
