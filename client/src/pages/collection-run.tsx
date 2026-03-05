import { useState, useEffect } from "react";
import { useParams } from "wouter";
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
import { Loader2, Play, Coins, FolderOpen, ChevronDown, ChevronRight, Clock, Zap, BarChart3 } from "lucide-react";
import type { Collection, Prompt } from "@shared/schema";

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

export default function CollectionRunPage() {
  const params = useParams<{ id: string }>();
  const collectionId = parseInt(params.id || "0");
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const [selectedModel, setSelectedModel] = useState("gpt-4o");
  const [userInput, setUserInput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState("");
  const [scores, setScores] = useState<RunScores | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());

  const { data: models } = useQuery<ModelInfo[]>({ queryKey: ["/api/models"] });
  const { data: balanceData } = useQuery<{ balance: number }>({
    queryKey: ["/api/credits/balance"],
    enabled: isAuthenticated,
  });
  const { data: items } = useQuery<Prompt[]>({
    queryKey: ["/api/collections", collectionId, "items"],
    enabled: !!collectionId,
  });

  const balance = balanceData?.balance ?? 0;
  const currentModelCredits = models?.find((m) => m.key === selectedModel)?.credits ?? 0;

  const toggleItem = (id: number) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleRun = async () => {
    if (!userInput.trim()) {
      toast({ description: "Enter a message", variant: "destructive" });
      return;
    }
    setIsRunning(true);
    setOutput("");
    setScores(null);
    setLatencyMs(null);

    try {
      const response = await fetchSSE("/api/run", {
        collectionId,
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
        if (data.content) setOutput((prev) => prev + data.content);
        if (data.done) {
          setScores(data.scores || null);
          setLatencyMs(data.latencyMs || null);
          queryClient.invalidateQueries({ queryKey: ["/api/credits/balance"] });
        }
        if (data.error) toast({ description: data.error, variant: "destructive" });
      }
    } catch (e: any) {
      toast({ description: e.message || "Run failed", variant: "destructive" });
    }
    setIsRunning(false);
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-login-required">Log in to run collections</h1>
        <Button asChild className="mt-4" data-testid="button-login-redirect">
          <a href="/api/login">Log in</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <FolderOpen className="w-5 h-5 text-muted-foreground" />
        <h1 className="text-2xl font-bold" data-testid="text-page-title">Run Collection</h1>
        <Badge variant="outline" className="ml-auto gap-1.5 no-default-hover-elevate no-default-active-elevate" data-testid="badge-balance">
          <Coins className="w-3.5 h-3.5" />
          {balance} credits
        </Badge>
      </div>

      {items && items.length > 0 && (
        <Card className="p-4 mb-6" data-testid="card-context-prompts">
          <h3 className="text-sm font-medium mb-3">Context Prompts ({items.length})</h3>
          <div className="space-y-2">
            {items.map((item) => (
              <div key={item.id} className="border rounded-md">
                <button
                  className="w-full text-left p-3 flex items-center gap-2"
                  onClick={() => toggleItem(item.id)}
                  data-testid={`button-toggle-item-${item.id}`}
                >
                  {expandedItems.has(item.id) ? (
                    <ChevronDown className="w-4 h-4 flex-shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 flex-shrink-0" />
                  )}
                  <Badge
                    variant="secondary"
                    className={`text-xs no-default-hover-elevate no-default-active-elevate ${
                      item.type === "persona"
                        ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                    }`}
                  >
                    {item.type === "persona" ? "Persona" : "Prompt"}
                  </Badge>
                  <span className="text-sm truncate">{item.title}</span>
                </button>
                {expandedItems.has(item.id) && (
                  <div className="px-3 pb-3">
                    <pre className="text-xs font-mono whitespace-pre-wrap max-h-[200px] overflow-y-auto bg-muted rounded p-2">
                      {item.content}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Model</label>
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger data-testid="select-model">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {models?.map((m) => (
                  <SelectItem key={m.key} value={m.key}>
                    <div className="flex items-center gap-3">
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
              placeholder="Ask a question using the collection as context..."
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              className="min-h-[150px] resize-y"
              data-testid="input-user-message"
            />
          </div>

          <Button
            className="w-full gap-1.5"
            onClick={handleRun}
            disabled={isRunning || !userInput.trim() || balance < currentModelCredits}
            data-testid="button-run"
          >
            {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {isRunning ? "Running..." : `Run (${currentModelCredits} credits)`}
          </Button>
        </div>

        <div className="lg:col-span-2 space-y-4">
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
            </div>
            <div className="font-mono text-sm whitespace-pre-wrap break-words max-h-[500px] overflow-y-auto min-h-[200px]" data-testid="text-output">
              {output || <span className="text-muted-foreground italic">Output will appear here...</span>}
            </div>
          </Card>

          {scores && (
            <Card className="p-4" data-testid="card-scores">
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <BarChart3 className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Quality Scores</span>
              </div>
              <div className="space-y-3">
                <ScoreBar label="Relevance" value={scores.relevance} />
                <ScoreBar label="Coherence" value={scores.coherence} />
                <ScoreBar label="Helpfulness" value={scores.helpfulness} />
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
