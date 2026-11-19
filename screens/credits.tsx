"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import type { CreditTransaction } from "@shared/schema";
import { ENHANCE_COST, REVIEW_COST } from "@shared/economy";
import type { Earnings } from "@shared/types";
import { EmptyState, Loaded, Page, PageTitle, RowsSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { formatCount, formatDate, plural } from "@/lib/display";
import { apiRequest, refresh } from "@/lib/queryClient";
import { cn } from "@/lib/utils";

const PACKS = [
  { id: "starter", name: "Starter", credits: 100, price: 5, text: "To try a few prompts" },
  { id: "pro", name: "Pro", credits: 500, price: 20, text: "For regular prompt writing" },
  { id: "power", name: "Power", credits: 1000, price: 35, text: "For reviewing answers often" },
] as const;

export default function CreditsPage() {
  const { toast } = useToast();
  const balance = useQuery<{ balance: number }>({ queryKey: ["/api/credits/balance"] });
  const earnings = useQuery<Earnings>({ queryKey: ["/api/earnings"] });
  const history = useQuery<CreditTransaction[]>({ queryKey: ["/api/credits/history"] });

  const claim = useMutation({
    mutationFn: (tier: string) => apiRequest("POST", "/api/credits/add", { tier }),
    onSuccess: async () => {
      await refresh("/api/credits");
      toast({ description: "Credits added" });
    },
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });

  return (
    <Page>
      <PageTitle
        hint={`Credits pay for Agora's own AI: ${plural(ENHANCE_COST, "credit")} to enhance a prompt, ${plural(REVIEW_COST, "credit")} to score a run`}
      >
        Credits
      </PageTitle>
      <dl className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2">
        <div className="bg-card p-5">
          <dt className="text-sm text-muted-foreground">Balance</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
            <Loaded query={balance} skeleton={<Skeleton className="h-9 w-24" />}>
              {(b) => formatCount(b.balance)}
            </Loaded>
          </dd>
        </div>
        <div className="bg-card p-5">
          <dt className="text-sm text-muted-foreground">Earned from the creator pool</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
            <Loaded query={earnings} skeleton={<Skeleton className="h-9 w-24" />}>
              {(e) => formatCount(e.totalEarnings)}
            </Loaded>
          </dd>
        </div>
      </dl>

      <h2 className="mt-10 text-lg font-semibold">Packs</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Billing isn&apos;t live, so each pack is free to claim once during the beta. The prices are what they&apos;re planned to
        cost.
      </p>
      <ul className="mt-4 grid gap-4 sm:grid-cols-3">
        {PACKS.map((pack) => (
          <li key={pack.id}>
            <Card className="flex h-full flex-col p-5">
              <h3 className="font-medium">{pack.name}</h3>
              <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{formatCount(pack.credits)} credits</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {pack.text}, planned at ${pack.price}
              </p>
              <Button variant="outline" className="mt-5" disabled={claim.isPending} onClick={() => claim.mutate(pack.id)}>
                Claim free
              </Button>
            </Card>
          </li>
        ))}
      </ul>

      <h2 className="mb-4 mt-10 text-lg font-semibold">History</h2>
      <Loaded query={history} skeleton={<RowsSkeleton className="h-12" />}>
        {(all) =>
          all.length === 0 ? (
            <EmptyState title="Nothing yet" />
          ) : (
            <ul className="divide-y rounded-lg border bg-card text-sm">
              {all.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate">{entry.description}</span>
                    <span className="block text-xs text-muted-foreground">{formatDate(entry.createdAt)}</span>
                  </span>
                  <span className={cn("shrink-0 font-medium tabular-nums", entry.amount > 0 && "text-good")}>
                    {entry.amount > 0 ? "+" : "−"}
                    {formatCount(Math.abs(entry.amount))}
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </Page>
  );
}
