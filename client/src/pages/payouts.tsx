import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Wallet,
  TrendingUp,
  Coins,
  ArrowRight,
  CheckCircle2,
  Circle,
  BookOpen,
  Star,
  Play,
  Clock,
  Trophy,
} from "lucide-react";
import type { Payout } from "@shared/schema";

function formatDate(date: string | Date) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

interface Eligibility {
  publishedPrompts: { required: number; current: number; met: boolean };
  totalStars: { required: number; current: number; met: boolean };
  promptRunsByOthers: { required: number; current: number; met: boolean };
  accountAge: { required: number; currentDays: number; met: boolean };
  totalEarnings: { required: number; current: number; met: boolean };
  isEligible: boolean;
}

function CriterionRow({
  icon: Icon,
  label,
  current,
  required,
  met,
  suffix,
}: {
  icon: any;
  label: string;
  current: number;
  required: number;
  met: boolean;
  suffix?: string;
}) {
  const progress = Math.min(100, (current / required) * 100);
  return (
    <div className="flex items-start gap-3 py-3" data-testid={`criterion-${label.toLowerCase().replace(/\s+/g, "-")}`}>
      <div className="mt-0.5">
        {met ? (
          <CheckCircle2 className="w-5 h-5 text-green-500" />
        ) : (
          <Circle className="w-5 h-5 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <Icon className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-medium">{label}</span>
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
          <span>
            {current} / {required} {suffix || ""}
          </span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              met ? "bg-green-500" : "bg-primary/60"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default function PayoutsPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const { data: eligibility, isLoading: eligLoading } = useQuery<Eligibility>({
    queryKey: ["/api/payouts/eligibility"],
    enabled: isAuthenticated,
  });

  const { data: balanceData } = useQuery<{ balance: number }>({
    queryKey: ["/api/credits/balance"],
    enabled: isAuthenticated,
  });

  const { data: earningsData } = useQuery<{ totalEarnings: number }>({
    queryKey: ["/api/earnings"],
    enabled: isAuthenticated,
  });

  const { data: payoutList, isLoading: payoutsLoading } = useQuery<Payout[]>({
    queryKey: ["/api/payouts"],
    enabled: isAuthenticated,
  });

  const requestMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/payouts/request", { amount: 50 });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payouts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/credits/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/payouts/eligibility"] });
      toast({ description: "Payout requested successfully" });
    },
    onError: () => {
      toast({ description: "Failed to request payout", variant: "destructive" });
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-login-required">Log in to view payouts</h1>
        <Button asChild className="mt-4" data-testid="button-login-redirect">
          <a href="/api/login">Log in</a>
        </Button>
      </div>
    );
  }

  const balance = balanceData?.balance ?? 0;
  const earnings = earningsData?.totalEarnings ?? 0;
  const canRequestPayout = eligibility?.isEligible && balance >= 50;

  const statusColor: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
    processing: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    completed: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
    failed: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  };

  const pendingPayouts = (payoutList || []).filter((p) => p.status === "pending" || p.status === "processing");
  const completedPayouts = (payoutList || []).filter((p) => p.status === "completed" || p.status === "failed");

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <Wallet className="w-5 h-5 text-muted-foreground" />
        <h1 className="text-2xl font-bold" data-testid="text-page-title">Payouts</h1>
      </div>

      {eligLoading ? (
        <div className="space-y-3 mb-8">
          <Skeleton className="h-48 w-full" />
        </div>
      ) : eligibility && !eligibility.isEligible ? (
        <Card className="p-6 mb-8" data-testid="card-eligibility">
          <div className="flex items-center gap-2 mb-4">
            <Trophy className="w-5 h-5 text-muted-foreground" />
            <h2 className="text-lg font-semibold">Payout Eligibility</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Meet all criteria below to unlock payouts. Keep creating and sharing great prompts!
          </p>
          <div className="divide-y">
            <CriterionRow
              icon={BookOpen}
              label="Published Prompts"
              current={eligibility.publishedPrompts.current}
              required={eligibility.publishedPrompts.required}
              met={eligibility.publishedPrompts.met}
            />
            <CriterionRow
              icon={Star}
              label="Total Stars"
              current={eligibility.totalStars.current}
              required={eligibility.totalStars.required}
              met={eligibility.totalStars.met}
            />
            <CriterionRow
              icon={Play}
              label="Runs by Others"
              current={eligibility.promptRunsByOthers.current}
              required={eligibility.promptRunsByOthers.required}
              met={eligibility.promptRunsByOthers.met}
            />
            <CriterionRow
              icon={Clock}
              label="Account Age"
              current={eligibility.accountAge.currentDays}
              required={eligibility.accountAge.required}
              met={eligibility.accountAge.met}
              suffix="days"
            />
            <CriterionRow
              icon={Coins}
              label="Credits Earned"
              current={eligibility.totalEarnings.current}
              required={eligibility.totalEarnings.required}
              met={eligibility.totalEarnings.met}
              suffix="credits"
            />
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <Card className="p-6" data-testid="card-earnings">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Total Earned</span>
          </div>
          <p className="text-3xl font-bold">{earnings}</p>
          <p className="text-xs text-muted-foreground mt-1">credits earned from runs</p>
        </Card>

        <Card className="p-6" data-testid="card-balance">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Coins className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Available Balance</span>
          </div>
          <p className="text-3xl font-bold">{balance}</p>
          <p className="text-xs text-muted-foreground mt-1">credits available</p>
        </Card>

        <Card className="p-6 flex flex-col justify-between" data-testid="card-request-payout">
          <div>
            <p className="text-sm text-muted-foreground mb-2">Minimum payout: 50 credits</p>
            {eligibility && !eligibility.isEligible && (
              <p className="text-xs text-destructive mb-2">Complete eligibility criteria first</p>
            )}
          </div>
          <Button
            className="w-full gap-1.5"
            onClick={() => requestMutation.mutate()}
            disabled={!canRequestPayout || requestMutation.isPending}
            data-testid="button-request-payout"
          >
            <ArrowRight className="w-4 h-4" />
            Request Payout
          </Button>
        </Card>
      </div>

      {pendingPayouts.length > 0 && (
        <>
          <h2 className="text-lg font-semibold mb-3">Pending Payouts</h2>
          <div className="space-y-2 mb-6" data-testid="pending-payout-list">
            {pendingPayouts.map((payout) => (
              <Card key={payout.id} className="p-4" data-testid={`card-payout-${payout.id}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-sm font-medium">{payout.amount} credits</span>
                    <Badge
                      variant="secondary"
                      className={`text-xs no-default-hover-elevate no-default-active-elevate ${statusColor[payout.status] || ""}`}
                    >
                      {payout.status}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">{formatDate(payout.createdAt)}</span>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <h2 className="text-lg font-semibold mb-3">Payout History</h2>
      {payoutsLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : completedPayouts.length > 0 ? (
        <div className="space-y-2" data-testid="payout-list">
          {completedPayouts.map((payout) => (
            <Card key={payout.id} className="p-4" data-testid={`card-payout-${payout.id}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-medium">{payout.amount} credits</span>
                  <Badge
                    variant="secondary"
                    className={`text-xs no-default-hover-elevate no-default-active-elevate ${statusColor[payout.status] || ""}`}
                  >
                    {payout.status}
                  </Badge>
                </div>
                <span className="text-xs text-muted-foreground">{formatDate(payout.createdAt)}</span>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground" data-testid="text-empty-state">No completed payouts yet.</p>
        </Card>
      )}
    </div>
  );
}
