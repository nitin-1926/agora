import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Coins, TrendingUp, ArrowUpRight, ArrowDownRight, Gift, CreditCard } from "lucide-react";
import type { CreditTransaction } from "@shared/schema";

const TIERS = [
  { id: "starter", name: "Starter", credits: 100, description: "Great for trying things out" },
  { id: "pro", name: "Pro", credits: 500, description: "For regular users" },
  { id: "power", name: "Power", credits: 1000, description: "Best value for power users" },
];

function formatDate(date: string | Date) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function CreditsPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const { data: balanceData, isLoading: balanceLoading } = useQuery<{ balance: number }>({
    queryKey: ["/api/credits/balance"],
    enabled: isAuthenticated,
  });

  const { data: history, isLoading: historyLoading } = useQuery<CreditTransaction[]>({
    queryKey: ["/api/credits/history"],
    enabled: isAuthenticated,
  });

  const { data: earningsData } = useQuery<{ totalEarnings: number }>({
    queryKey: ["/api/earnings"],
    enabled: isAuthenticated,
  });

  const purchaseMutation = useMutation({
    mutationFn: async (tier: string) => {
      const res = await apiRequest("POST", "/api/credits/add", { tier });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/credits/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/credits/history"] });
      toast({ description: `Added ${data.balance !== undefined ? "credits" : "credits"} to your account` });
    },
    onError: () => {
      toast({ description: "Failed to add credits", variant: "destructive" });
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-login-required">Log in to manage credits</h1>
        <Button asChild className="mt-4" data-testid="button-login-redirect">
          <a href="/api/login">Log in</a>
        </Button>
      </div>
    );
  }

  const balance = balanceData?.balance ?? 0;
  const earnings = earningsData?.totalEarnings ?? 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <Coins className="w-5 h-5 text-muted-foreground" />
        <h1 className="text-2xl font-bold" data-testid="text-page-title">Credits</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <Card className="p-6" data-testid="card-balance">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Coins className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Current Balance</span>
          </div>
          {balanceLoading ? (
            <Skeleton className="h-10 w-32" />
          ) : (
            <p className="text-4xl font-bold" data-testid="text-balance">{balance}</p>
          )}
          <p className="text-xs text-muted-foreground mt-1">credits available</p>
        </Card>

        <Card className="p-6" data-testid="card-earnings">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Creator Earnings</span>
          </div>
          <p className="text-4xl font-bold" data-testid="text-earnings">{earnings}</p>
          <p className="text-xs text-muted-foreground mt-1">credits earned from prompt runs</p>
        </Card>
      </div>

      <h2 className="text-lg font-semibold mb-4" data-testid="text-section-purchase">Get Credits</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {TIERS.map((tier) => (
          <Card key={tier.id} className="p-6 text-center" data-testid={`card-tier-${tier.id}`}>
            <h3 className="text-lg font-semibold mb-1">{tier.name}</h3>
            <p className="text-3xl font-bold mb-1">{tier.credits}</p>
            <p className="text-sm text-muted-foreground mb-4">{tier.description}</p>
            <Button
              className="w-full gap-1.5"
              onClick={() => purchaseMutation.mutate(tier.id)}
              disabled={purchaseMutation.isPending}
              data-testid={`button-buy-${tier.id}`}
            >
              <CreditCard className="w-4 h-4" />
              Get Credits
            </Button>
          </Card>
        ))}
      </div>

      <h2 className="text-lg font-semibold mb-4" data-testid="text-section-history">Transaction History</h2>
      {historyLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : history && history.length > 0 ? (
        <div className="space-y-2" data-testid="transaction-list">
          {history.map((tx) => (
            <Card key={tx.id} className="p-3" data-testid={`card-transaction-${tx.id}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1 flex-wrap">
                  {tx.amount > 0 ? (
                    <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                      {tx.type === "bonus" ? (
                        <Gift className="w-4 h-4 text-green-600 dark:text-green-400" />
                      ) : tx.type === "earning" ? (
                        <TrendingUp className="w-4 h-4 text-green-600 dark:text-green-400" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 text-green-600 dark:text-green-400" />
                      )}
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0">
                      <ArrowDownRight className="w-4 h-4 text-red-600 dark:text-red-400" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm truncate">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(tx.createdAt)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge
                    variant="secondary"
                    className={`text-xs no-default-hover-elevate no-default-active-elevate ${
                      tx.type === "purchase" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" :
                      tx.type === "earning" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" :
                      tx.type === "bonus" ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300" :
                      "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300"
                    }`}
                  >
                    {tx.type}
                  </Badge>
                  <span className={`text-sm font-semibold ${tx.amount > 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
                    {tx.amount > 0 ? "+" : ""}{tx.amount}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground" data-testid="text-empty-history">No transactions yet.</p>
        </Card>
      )}
    </div>
  );
}
