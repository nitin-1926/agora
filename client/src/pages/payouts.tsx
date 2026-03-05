import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Wallet, TrendingUp, Coins, ArrowRight } from "lucide-react";
import type { Payout } from "@shared/schema";

function formatDate(date: string | Date) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function PayoutsPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const { data: balanceData } = useQuery<{ balance: number }>({
    queryKey: ["/api/credits/balance"],
    enabled: isAuthenticated,
  });

  const { data: earningsData } = useQuery<{ totalEarnings: number }>({
    queryKey: ["/api/earnings"],
    enabled: isAuthenticated,
  });

  const { data: payoutList, isLoading } = useQuery<Payout[]>({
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
      toast({ description: "Payout requested" });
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
  const canRequestPayout = balance >= 50;

  const statusColor: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
    processing: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    completed: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
    failed: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <Wallet className="w-5 h-5 text-muted-foreground" />
        <h1 className="text-2xl font-bold" data-testid="text-page-title">Payouts</h1>
      </div>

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

      <h2 className="text-lg font-semibold mb-4">Payout History</h2>
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : payoutList && payoutList.length > 0 ? (
        <div className="space-y-2" data-testid="payout-list">
          {payoutList.map((payout) => (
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
          <p className="text-muted-foreground" data-testid="text-empty-state">No payout requests yet.</p>
        </Card>
      )}
    </div>
  );
}
