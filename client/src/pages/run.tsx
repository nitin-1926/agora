import { useState, useRef, useEffect, useCallback } from "react";
import { useSearch, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { streamSSE, fetchSSE } from "@/lib/streaming";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import {
  Loader2,
  Play,
  Coins,
  Zap,
  Clock,
  BarChart3,
  FlaskConical,
  X,
  Trophy,
  Search,
} from "lucide-react";
import type { Prompt, Collection } from "@shared/schema";

interface ModelInfo {
  key: string;
  provider: string;
  model: string;
  credits: number;
}

interface RunScores {
  relevance: number;
  coherence: number;
  helpfulness: number;
}

interface CouncilScore {
  promptId: number;
  rank: number;
  overall: number;
  reasoning: string;
}

interface PromptResult {
  promptId: number;
  promptTitle: string;
  output: string;
  scores: RunScores | null;
  latencyMs: number;
  runId: number;
  done: boolean;
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  const color = value >= 80 ? "bg-green-500" : value >= 60 ? "bg-yellow-500" : "bg-red-500";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{value}/100</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function PromptMentionInput({
  onSelect,
  selectedPrompts,
}: {
  onSelect: (prompt: Prompt) => void;
  selectedPrompts: Prompt[];
}) {
  const { isAuthenticated } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [open, setOpen] = useState(false);

  const { data: collections } = useQuery<Collection[]>({
    queryKey: ["/api/collections"],
    enabled: isAuthenticated,
  });

  const collectionQueries = (collections || []).map((c) => c.id);
  const { data: allCollectionItems } = useQuery<Record<number, Prompt[]>>({
    queryKey: ["/api/collections/all-items", collectionQueries],
    queryFn: async () => {
      const result: Record<number, Prompt[]> = {};
      for (const id of collectionQueries) {
        const res = await fetch(`/api/collections/${id}/items`, { credentials: "include" });
        if (res.ok) result[id] = await res.json();
      }
      return result;
    },
    enabled: isAuthenticated && collectionQueries.length > 0,
  });

  const allPrompts: Prompt[] = [];
  const seenIds = new Set<number>();
  if (allCollectionItems) {
    Object.values(allCollectionItems).forEach((items) => {
      items.forEach((p) => {
        if (!seenIds.has(p.id) && !selectedPrompts.find((sp) => sp.id === p.id)) {
          seenIds.add(p.id);
          allPrompts.push(p);
        }
      });
    });
  }

  const filtered = searchQuery.trim()
    ? allPrompts.filter((p) => p.title.toLowerCase().includes(searchQuery.toLowerCase()))
    : allPrompts;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          disabled={selectedPrompts.length >= 5}
          data-testid="button-add-prompt"
        >
          <Search className="w-3.5 h-3.5" />
          @ Add Prompt
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-2" align="start">
        <Input
          placeholder="Search prompts from your collections..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-8 text-sm mb-2"
          autoFocus
          data-testid="input-search-prompts"
        />
        <div className="max-h-64 overflow-y-auto space-y-0.5">
          {collections?.map((col) => {
            const colItems = allCollectionItems?.[col.id] || [];
            const matchingItems = colItems.filter(
              (p) =>
                !selectedPrompts.find((sp) => sp.id === p.id) &&
                (!searchQuery.trim() || p.title.toLowerCase().includes(searchQuery.toLowerCase()))
            );
            if (matchingItems.length === 0) return null;
            return (
              <div key={col.id}>
                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-2 py-1">
                  {col.name}
                </div>
                {matchingItems.map((p) => (
                  <button
                    key={p.id}
                    className="w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded hover:bg-accent text-left"
                    onClick={() => {
                      onSelect(p);
                      setSearchQuery("");
                      if (selectedPrompts.length >= 4) setOpen(false);
                    }}
                    data-testid={`mention-prompt-${p.id}`}
                  >
                    <Badge
                      variant="secondary"
                      className={`text-[10px] no-default-hover-elevate no-default-active-elevate flex-shrink-0 ${
                        p.type === "persona"
                          ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                          : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                      }`}
                    >
                      {p.type === "persona" ? "P" : "Q"}
                    </Badge>
                    <span className="truncate">{p.title}</span>
                  </button>
                ))}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-3" data-testid="text-no-prompts">
              {allPrompts.length === 0
                ? "No prompts in your collections yet. Save some prompts first."
                : "No matching prompts found."}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function RunPage() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const promptIdParam = params.get("promptId");
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [selectedModel, setSelectedModel] = useState("gpt-4o");
  const [userInput, setUserInput] = useState("");
  const [selectedPrompts, setSelectedPrompts] = useState<Prompt[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<PromptResult[]>([]);
  const [councilScores, setCouncilScores] = useState<CouncilScore[] | null>(null);
  const resultsRef = useRef<Record<number, string>>({});

  const { data: models } = useQuery<ModelInfo[]>({ queryKey: ["/api/models"] });
  const { data: balanceData } = useQuery<{ balance: number }>({
    queryKey: ["/api/credits/balance"],
    enabled: isAuthenticated,
  });
  const { data: preselectedPrompt } = useQuery<Prompt>({
    queryKey: ["/api/prompts", parseInt(promptIdParam || "0")],
    enabled: !!promptIdParam,
  });

  useEffect(() => {
    if (preselectedPrompt && !selectedPrompts.find((p) => p.id === preselectedPrompt.id)) {
      setSelectedPrompts((prev) => [...prev, preselectedPrompt]);
    }
  }, [preselectedPrompt]);

  const balance = balanceData?.balance ?? 0;
  const currentModelCredits = models?.find((m) => m.key === selectedModel)?.credits ?? 0;
  const totalCost = currentModelCredits * selectedPrompts.length;

  const handleAddPrompt = useCallback((prompt: Prompt) => {
    setSelectedPrompts((prev) => {
      if (prev.length >= 5 || prev.find((p) => p.id === prompt.id)) return prev;
      return [...prev, prompt];
    });
  }, []);

  const handleRemovePrompt = useCallback((promptId: number) => {
    setSelectedPrompts((prev) => prev.filter((p) => p.id !== promptId));
  }, []);

  const handleRun = async () => {
    if (!userInput.trim()) {
      toast({ description: "Enter your query first", variant: "destructive" });
      return;
    }
    if (selectedPrompts.length === 0) {
      toast({ description: "Add at least one prompt to run", variant: "destructive" });
      return;
    }

    setIsRunning(true);
    setResults([]);
    setCouncilScores(null);
    resultsRef.current = {};

    try {
      const response = await fetchSSE("/api/run/playground", {
        promptIds: selectedPrompts.map((p) => p.id),
        model: selectedModel,
        userInput: userInput.trim(),
      });

      if (!response.ok) {
        const err = await response.json();
        toast({ description: err.message || "Run failed", variant: "destructive" });
        setIsRunning(false);
        return;
      }

      for await (const data of streamSSE(response)) {
        if (data.promptStart) {
          setResults((prev) => [
            ...prev,
            {
              promptId: data.promptStart,
              promptTitle: data.promptTitle,
              output: "",
              scores: null,
              latencyMs: 0,
              runId: data.runId,
              done: false,
            },
          ]);
          resultsRef.current[data.promptStart] = "";
        }
        if (data.content && data.promptId) {
          resultsRef.current[data.promptId] = (resultsRef.current[data.promptId] || "") + data.content;
          setResults((prev) =>
            prev.map((r) =>
              r.promptId === data.promptId ? { ...r, output: resultsRef.current[data.promptId] } : r
            )
          );
        }
        if (data.promptDone) {
          setResults((prev) =>
            prev.map((r) =>
              r.promptId === data.promptDone
                ? { ...r, scores: data.scores || null, latencyMs: data.latencyMs || 0, runId: data.runId || r.runId, done: true }
                : r
            )
          );
        }
        if (data.done) {
          if (data.councilScores) {
            setCouncilScores(data.councilScores);
          }
          queryClient.invalidateQueries({ queryKey: ["/api/credits/balance"] });
          queryClient.invalidateQueries({ queryKey: ["/api/runs"] });
        }
        if (data.error) {
          toast({ description: data.error, variant: "destructive" });
        }
      }
    } catch (e: any) {
      toast({ description: e.message || "Run failed", variant: "destructive" });
    }
    setIsRunning(false);
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-login-required">Log in to use the Playground</h1>
        <p className="text-muted-foreground mt-2 mb-6">Compare prompts side-by-side with AI scoring.</p>
        <Button asChild data-testid="button-login-redirect">
          <a href="/api/login">Log in</a>
        </Button>
      </div>
    );
  }

  const getRank = (promptId: number) => {
    if (!councilScores) return null;
    return councilScores.find((s) => s.promptId === promptId);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-page-title">
            <FlaskConical className="w-6 h-6" />
            Playground
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Run multiple prompts against one model. Compare outputs with AI scoring.
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5 no-default-hover-elevate no-default-active-elevate" data-testid="badge-balance">
          <Coins className="w-3.5 h-3.5" />
          {balance} credits
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Prompts (up to 5)</label>
            <div className="space-y-1.5">
              {selectedPrompts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 bg-accent/50 rounded-md px-2.5 py-1.5"
                  data-testid={`chip-prompt-${p.id}`}
                >
                  <Badge
                    variant="secondary"
                    className={`text-[10px] no-default-hover-elevate no-default-active-elevate flex-shrink-0 ${
                      p.type === "persona"
                        ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                    }`}
                  >
                    {p.type === "persona" ? "P" : "Q"}
                  </Badge>
                  <span className="text-sm truncate flex-1">{p.title}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-5 w-5"
                    onClick={() => handleRemovePrompt(p.id)}
                    data-testid={`button-remove-prompt-${p.id}`}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
            <PromptMentionInput onSelect={handleAddPrompt} selectedPrompts={selectedPrompts} />
            {selectedPrompts.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Use "@" to pick prompts from your collections
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Model</label>
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger data-testid="select-model">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {models?.map((m) => (
                  <SelectItem key={m.key} value={m.key} data-testid={`option-model-${m.key}`}>
                    <div className="flex items-center justify-between gap-3 w-full">
                      <span>{m.key}</span>
                      <Badge variant="secondary" className="text-[10px] no-default-hover-elevate no-default-active-elevate">
                        {m.credits} cr
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Your Query</label>
            <Textarea
              placeholder="Type your query here..."
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              className="min-h-[150px] resize-y"
              data-testid="input-user-message"
            />
          </div>

          <Button
            className="w-full gap-1.5"
            onClick={handleRun}
            disabled={isRunning || !userInput.trim() || selectedPrompts.length === 0 || balance < totalCost}
            data-testid="button-run-all"
          >
            {isRunning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            {isRunning ? "Running..." : `Run All (${totalCost} credits)`}
          </Button>

          {selectedPrompts.length > 0 && balance < totalCost && (
            <p className="text-xs text-destructive text-center">
              Insufficient credits.{" "}
              <Link href="/credits" className="underline" data-testid="link-buy-credits">
                Get more
              </Link>
            </p>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {results.length === 0 && !isRunning && (
            <Card className="p-8 text-center">
              <FlaskConical className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground" data-testid="text-empty-state">
                Select prompts, choose a model, and run to compare outputs side-by-side
              </p>
            </Card>
          )}

          {results.map((result) => {
            const council = getRank(result.promptId);
            return (
              <Card key={result.promptId} className="p-4" data-testid={`card-result-${result.promptId}`}>
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  {council && (
                    <Badge
                      variant={council.rank === 1 ? "default" : "secondary"}
                      className={`text-xs gap-1 no-default-hover-elevate no-default-active-elevate ${
                        council.rank === 1
                          ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300"
                          : ""
                      }`}
                      data-testid={`badge-rank-${result.promptId}`}
                    >
                      <Trophy className="w-3 h-3" />
                      #{council.rank}
                    </Badge>
                  )}
                  <Badge variant="outline" className="text-xs no-default-hover-elevate no-default-active-elevate">
                    {result.promptTitle}
                  </Badge>
                  {result.done && result.latencyMs > 0 && (
                    <Badge variant="secondary" className="text-[10px] gap-1 no-default-hover-elevate no-default-active-elevate">
                      <Clock className="w-3 h-3" />
                      {(result.latencyMs / 1000).toFixed(1)}s
                    </Badge>
                  )}
                  {!result.done && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                  )}
                </div>

                <div className="font-mono text-sm whitespace-pre-wrap break-words max-h-[400px] overflow-y-auto min-h-[100px]" data-testid={`text-output-${result.promptId}`}>
                  {result.output || <span className="text-muted-foreground italic">Generating...</span>}
                </div>

                {(result.scores || council) && (
                  <div className="mt-3 pt-3 border-t">
                    {council && (
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <BarChart3 className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="text-xs font-medium text-muted-foreground">
                          Council: {council.overall}/100
                        </span>
                        <span className="text-xs text-muted-foreground italic">{council.reasoning}</span>
                      </div>
                    )}
                    {result.scores && (
                      <div className="space-y-2">
                        <ScoreBar label="Relevance" value={result.scores.relevance} />
                        <ScoreBar label="Coherence" value={result.scores.coherence} />
                        <ScoreBar label="Helpfulness" value={result.scores.helpfulness} />
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
