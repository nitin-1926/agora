import { useState, useRef, useEffect } from "react";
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
import { Loader2, Play, Coins, Zap, Clock, BarChart3, GitCompare } from "lucide-react";
import type { Prompt } from "@shared/schema";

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

interface CompareResult {
  model: string;
  output: string;
  scores: RunScores | null;
  latencyMs: number;
  runId: number;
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

export default function RunPage() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const promptIdParam = params.get("promptId");
  const collectionIdParam = params.get("collectionId");
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [selectedModel, setSelectedModel] = useState("gpt-4o");
  const [userInput, setUserInput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState("");
  const [scores, setScores] = useState<RunScores | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [tokenCount, setTokenCount] = useState<number | null>(null);

  const [compareMode, setCompareMode] = useState(false);
  const [selectedModels, setSelectedModels] = useState<string[]>(["gpt-4o", "claude-sonnet"]);
  const [isComparing, setIsComparing] = useState(false);
  const [compareResults, setCompareResults] = useState<CompareResult[]>([]);
  const compareOutputsRef = useRef<Record<string, string>>({});

  const outputRef = useRef<HTMLDivElement>(null);

  const { data: models } = useQuery<ModelInfo[]>({ queryKey: ["/api/models"] });
  const { data: balanceData } = useQuery<{ balance: number }>({
    queryKey: ["/api/credits/balance"],
    enabled: isAuthenticated,
  });
  const { data: prompt } = useQuery<Prompt>({
    queryKey: ["/api/prompts", parseInt(promptIdParam || "0")],
    enabled: !!promptIdParam,
  });

  const balance = balanceData?.balance ?? 0;
  const currentModelCredits = models?.find((m) => m.key === selectedModel)?.credits ?? 0;
  const compareTotalCredits = selectedModels.reduce((sum, key) => {
    const m = models?.find((mod) => mod.key === key);
    return sum + (m?.credits ?? 0);
  }, 0);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output, compareResults]);

  const handleRun = async () => {
    if (!userInput.trim()) {
      toast({ description: "Enter a message to run", variant: "destructive" });
      return;
    }
    setIsRunning(true);
    setOutput("");
    setScores(null);
    setLatencyMs(null);
    setTokenCount(null);

    try {
      const response = await fetchSSE("/api/run", {
        promptId: promptIdParam ? parseInt(promptIdParam) : undefined,
        collectionId: collectionIdParam ? parseInt(collectionIdParam) : undefined,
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
        if (data.content) {
          setOutput((prev) => prev + data.content);
        }
        if (data.done) {
          setScores(data.scores || null);
          setLatencyMs(data.latencyMs || null);
          setTokenCount(data.tokenCount || null);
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

  const handleCompare = async () => {
    if (!userInput.trim()) {
      toast({ description: "Enter a message to compare", variant: "destructive" });
      return;
    }
    if (selectedModels.length < 2) {
      toast({ description: "Select at least 2 models", variant: "destructive" });
      return;
    }
    setIsComparing(true);
    setCompareResults([]);
    compareOutputsRef.current = {};

    try {
      const response = await fetchSSE("/api/run/compare", {
        promptId: promptIdParam ? parseInt(promptIdParam) : undefined,
        models: selectedModels,
        userInput: userInput.trim(),
      });

      if (!response.ok) {
        const err = await response.json();
        toast({ description: err.message || "Compare failed", variant: "destructive" });
        setIsComparing(false);
        return;
      }

      for await (const data of streamSSE(response)) {
        if (data.content && data.model) {
          compareOutputsRef.current[data.model] = (compareOutputsRef.current[data.model] || "") + data.content;
          setCompareResults((prev) => {
            const idx = prev.findIndex((r) => r.model === data.model);
            if (idx >= 0) {
              const updated = [...prev];
              updated[idx] = { ...updated[idx], output: compareOutputsRef.current[data.model] };
              return updated;
            }
            return [...prev, { model: data.model, output: compareOutputsRef.current[data.model], scores: null, latencyMs: 0, runId: 0 }];
          });
        }
        if (data.modelStart) {
          if (!compareOutputsRef.current[data.modelStart]) {
            compareOutputsRef.current[data.modelStart] = "";
            setCompareResults((prev) => {
              if (prev.find((r) => r.model === data.modelStart)) return prev;
              return [...prev, { model: data.modelStart, output: "", scores: null, latencyMs: 0, runId: data.runId || 0 }];
            });
          }
        }
        if (data.modelDone) {
          setCompareResults((prev) =>
            prev.map((r) =>
              r.model === data.modelDone
                ? { ...r, scores: data.scores || null, latencyMs: data.latencyMs || 0, runId: data.runId || r.runId }
                : r
            )
          );
        }
        if (data.done) {
          queryClient.invalidateQueries({ queryKey: ["/api/credits/balance"] });
          queryClient.invalidateQueries({ queryKey: ["/api/runs"] });
        }
        if (data.error) {
          toast({ description: data.error, variant: "destructive" });
        }
      }
    } catch (e: any) {
      toast({ description: e.message || "Compare failed", variant: "destructive" });
    }
    setIsComparing(false);
  };

  const toggleCompareModel = (key: string) => {
    setSelectedModels((prev) =>
      prev.includes(key) ? prev.filter((m) => m !== key) : prev.length < 4 ? [...prev, key] : prev
    );
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-login-required">Log in to run prompts</h1>
        <p className="text-muted-foreground mt-2 mb-6">You need to be logged in to use the prompt runner.</p>
        <Button asChild data-testid="button-login-redirect">
          <a href="/api/login">Log in</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">
            {compareMode ? "Compare Models" : "Run Prompt"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {compareMode ? "Run the same prompt across multiple models" : "Execute a prompt against an AI model"}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Badge variant="outline" className="gap-1.5 no-default-hover-elevate no-default-active-elevate" data-testid="badge-balance">
            <Coins className="w-3.5 h-3.5" />
            {balance} credits
          </Badge>
          <Button
            variant={compareMode ? "default" : "outline"}
            size="sm"
            onClick={() => setCompareMode(!compareMode)}
            data-testid="button-toggle-compare"
          >
            <GitCompare className="w-4 h-4 mr-1" />
            {compareMode ? "Single Mode" : "Compare"}
          </Button>
        </div>
      </div>

      {prompt && (
        <Card className="p-4 mb-4" data-testid="card-prompt-context">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Badge
              variant="outline"
              className={`text-xs no-default-hover-elevate no-default-active-elevate ${
                prompt.type === "persona"
                  ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                  : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
              }`}
            >
              {prompt.type === "persona" ? "Persona" : "Prompt"}
            </Badge>
            <span className="text-sm font-medium">{prompt.title}</span>
          </div>
          <p className="text-xs text-muted-foreground line-clamp-2">{prompt.description}</p>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          {!compareMode ? (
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
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium">Models (2-4)</label>
              <div className="space-y-1.5">
                {models?.map((m) => (
                  <Button
                    key={m.key}
                    variant={selectedModels.includes(m.key) ? "default" : "outline"}
                    size="sm"
                    className="w-full justify-between"
                    onClick={() => toggleCompareModel(m.key)}
                    data-testid={`button-compare-model-${m.key}`}
                  >
                    <span>{m.key}</span>
                    <Badge variant="secondary" className="text-[10px] no-default-hover-elevate no-default-active-elevate">
                      {m.credits} cr
                    </Badge>
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Your Message</label>
            <Textarea
              placeholder="Type your query here..."
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              className="min-h-[150px] resize-y"
              data-testid="input-user-message"
            />
          </div>

          {!compareMode ? (
            <Button
              className="w-full gap-1.5"
              onClick={handleRun}
              disabled={isRunning || !userInput.trim() || balance < currentModelCredits}
              data-testid="button-run"
            >
              {isRunning ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              {isRunning ? "Running..." : `Run (${currentModelCredits} credits)`}
            </Button>
          ) : (
            <Button
              className="w-full gap-1.5"
              onClick={handleCompare}
              disabled={isComparing || !userInput.trim() || selectedModels.length < 2 || balance < compareTotalCredits}
              data-testid="button-compare-run"
            >
              {isComparing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <GitCompare className="w-4 h-4" />
              )}
              {isComparing ? "Comparing..." : `Compare (${compareTotalCredits} credits)`}
            </Button>
          )}

          {balance < (compareMode ? compareTotalCredits : currentModelCredits) && (
            <p className="text-xs text-destructive text-center">
              Insufficient credits.{" "}
              <Link href="/credits" className="underline" data-testid="link-buy-credits">
                Buy more
              </Link>
            </p>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {!compareMode ? (
            <>
              <Card className="p-4" data-testid="card-output">
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Output</span>
                  {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
                  {latencyMs !== null && (
                    <Badge variant="secondary" className="text-[10px] gap-1 no-default-hover-elevate no-default-active-elevate">
                      <Clock className="w-3 h-3" />
                      {(latencyMs / 1000).toFixed(1)}s
                    </Badge>
                  )}
                  {tokenCount !== null && (
                    <Badge variant="secondary" className="text-[10px] gap-1 no-default-hover-elevate no-default-active-elevate">
                      <Zap className="w-3 h-3" />
                      ~{tokenCount} tokens
                    </Badge>
                  )}
                </div>
                <div
                  ref={outputRef}
                  className="font-mono text-sm whitespace-pre-wrap break-words max-h-[500px] overflow-y-auto min-h-[200px]"
                  data-testid="text-output"
                >
                  {output || (
                    <span className="text-muted-foreground italic">
                      Output will appear here...
                    </span>
                  )}
                </div>
              </Card>

              {scores && (
                <Card className="p-4" data-testid="card-scores">
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <BarChart3 className="w-4 h-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Quality Scores
                    </span>
                  </div>
                  <div className="space-y-3">
                    <ScoreBar label="Relevance" value={scores.relevance} />
                    <ScoreBar label="Coherence" value={scores.coherence} />
                    <ScoreBar label="Helpfulness" value={scores.helpfulness} />
                  </div>
                </Card>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {compareResults.length === 0 && !isComparing && (
                <Card className="p-8 text-center">
                  <p className="text-muted-foreground" data-testid="text-compare-empty">
                    Select models and run to see side-by-side comparison
                  </p>
                </Card>
              )}
              {compareResults.map((result) => (
                <Card key={result.model} className="p-4" data-testid={`card-compare-${result.model}`}>
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <Badge variant="outline" className="text-xs no-default-hover-elevate no-default-active-elevate">
                      {result.model}
                    </Badge>
                    {result.latencyMs > 0 && (
                      <Badge variant="secondary" className="text-[10px] gap-1 no-default-hover-elevate no-default-active-elevate">
                        <Clock className="w-3 h-3" />
                        {(result.latencyMs / 1000).toFixed(1)}s
                      </Badge>
                    )}
                    {isComparing && !result.scores && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                    )}
                  </div>
                  <div className="font-mono text-sm whitespace-pre-wrap break-words max-h-[300px] overflow-y-auto min-h-[100px]">
                    {result.output || <span className="text-muted-foreground italic">Waiting...</span>}
                  </div>
                  {result.scores && (
                    <div className="mt-3 pt-3 border-t space-y-2">
                      <ScoreBar label="Relevance" value={result.scores.relevance} />
                      <ScoreBar label="Coherence" value={result.scores.coherence} />
                      <ScoreBar label="Helpfulness" value={result.scores.helpfulness} />
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
