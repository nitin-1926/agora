import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { History, Clock, Zap, Coins, BarChart3 } from "lucide-react";
import type { PromptRun } from "@shared/schema";

function formatDate(date: string | Date) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function RunHistoryPage() {
  const { isAuthenticated } = useAuth();

  const { data: runs, isLoading } = useQuery<PromptRun[]>({
    queryKey: ["/api/runs"],
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-login-required">Log in to view run history</h1>
        <p className="text-muted-foreground mt-2 mb-6">You need to be logged in to see your past runs.</p>
        <Button asChild data-testid="button-login-redirect">
          <a href="/api/login">Log in</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <History className="w-5 h-5 text-muted-foreground" />
        <h1 className="text-2xl font-bold" data-testid="text-page-title">Run History</h1>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : runs && runs.length > 0 ? (
        <div className="space-y-3" data-testid="run-list">
          {runs.map((run) => (
            <RunCard key={run.id} run={run} />
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center">
          <History className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
          <p className="text-muted-foreground" data-testid="text-empty-state">No runs yet. Try running a prompt!</p>
        </Card>
      )}
    </div>
  );
}

function RunCard({ run }: { run: PromptRun }) {
  const [expanded, setExpanded] = useState(false);
  const scores = run.scores as { relevance: number; coherence: number; helpfulness: number } | null;
  const avgScore = scores ? Math.round((scores.relevance + scores.coherence + scores.helpfulness) / 3) : null;

  return (
    <Card className="p-4" data-testid={`card-run-${run.id}`}>
      <div
        className="flex items-center justify-between gap-3 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
        data-testid={`button-toggle-run-${run.id}`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
          <Badge variant="outline" className="text-xs no-default-hover-elevate no-default-active-elevate" data-testid={`badge-model-${run.id}`}>
            {run.model}
          </Badge>
          <span className="text-sm truncate" data-testid={`text-input-${run.id}`}>
            {run.userInput.substring(0, 80)}{run.userInput.length > 80 ? "..." : ""}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
          {avgScore !== null && (
            <Badge
              variant="secondary"
              className={`text-[10px] gap-1 no-default-hover-elevate no-default-active-elevate ${
                avgScore >= 80 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" :
                avgScore >= 60 ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300" :
                "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
              }`}
            >
              <BarChart3 className="w-3 h-3" />
              {avgScore}
            </Badge>
          )}
          <Badge variant="secondary" className="text-[10px] gap-1 no-default-hover-elevate no-default-active-elevate">
            <Coins className="w-3 h-3" />
            {run.creditCost}
          </Badge>
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDate(run.createdAt)}
          </span>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t space-y-3">
          <div>
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Input</span>
            <p className="text-sm mt-1 whitespace-pre-wrap" data-testid={`text-full-input-${run.id}`}>{run.userInput}</p>
          </div>
          <div>
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Output</span>
            <pre className="text-sm mt-1 whitespace-pre-wrap font-mono max-h-[300px] overflow-y-auto" data-testid={`text-output-${run.id}`}>
              {run.output || "(no output)"}
            </pre>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
            {run.latencyMs > 0 && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {(run.latencyMs / 1000).toFixed(1)}s
              </span>
            )}
            {run.tokenCount > 0 && (
              <span className="flex items-center gap-1">
                <Zap className="w-3 h-3" />
                ~{run.tokenCount} tokens
              </span>
            )}
          </div>
          {scores && (
            <div className="grid grid-cols-3 gap-3">
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Relevance</p>
                <p className="text-lg font-bold">{scores.relevance}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Coherence</p>
                <p className="text-lg font-bold">{scores.coherence}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Helpfulness</p>
                <p className="text-lg font-bold">{scores.helpfulness}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
