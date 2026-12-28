"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { ENGAGEMENT_POINTS, MIN_PEOPLE, MONTHLY_POOL, type EngagementEvent } from "@shared/economy";
import type { Payout } from "@shared/schema";
import type { Earnings } from "@shared/types";
import { EmptyState, Loaded, Page, PageTitle, RowsSkeleton } from "@/components/states";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { formatCount, formatDate, plural } from "@/lib/display";
import { apiRequest, refresh } from "@/lib/queryClient";

const MINIMUM = 50;

type Criterion = { required: number; current: number; met: boolean };
type Eligibility = {
  publishedPrompts: Criterion;
  totalStars: Criterion;
  peopleWhoRan: Criterion;
  accountAge: { required: number; currentDays: number; met: boolean };
  totalEarnings: Criterion;
  isEligible: boolean;
};

const EVENTS: Record<EngagementEvent, string> = {
  run: "Runs",
  star: "Stars",
  fork: "Forks",
  comment: "Comments",
  copy: "Copies",
  download: "Downloads",
  share: "Shares",
  view: "Views",
};

const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Pending", tone: "warn" },
  processing: { label: "Processing", tone: "neutral" },
  completed: { label: "Paid", tone: "good" },
  failed: { label: "Failed", tone: "bad" },
};

export default function EarningsPage() {
  const { toast } = useToast();
  const eligibility = useQuery<Eligibility>({ queryKey: ["/api/payouts/eligibility"] });
  const earnings = useQuery<Earnings>({ queryKey: ["/api/earnings"] });
  const { data: credits } = useQuery<{ balance: number }>({ queryKey: ["/api/credits/balance"] });
  const payouts = useQuery<Payout[]>({ queryKey: ["/api/payouts"] });

  const paidOut = payouts.data?.filter((p) => p.status !== "failed").reduce((sum, p) => sum + p.amount, 0) ?? 0;
  const available = Math.max(0, Math.min((earnings.data?.totalEarnings ?? 0) - paidOut, credits?.balance ?? 0));

  const request = useMutation({
    mutationFn: () => apiRequest("POST", "/api/payouts/request", { amount: available }),
    onSuccess: async () => {
      await refresh("/api/payouts", "/api/credits");
      toast({ description: "Payout requested" });
    },
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });

  return (
    <Page>
      <PageTitle hint={`Every month, ${formatCount(MONTHLY_POOL)} credits are shared among creators by how much people use their prompts`}>
        Earnings
      </PageTitle>
      <Card className="flex flex-wrap items-end justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-muted-foreground">Ready to pay out</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">{plural(available, "credit")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatCount(earnings.data?.totalEarnings ?? 0)} earned in total. The minimum is {MINIMUM}.
          </p>
        </div>
        <Button disabled={!eligibility.data?.isEligible || available < MINIMUM || request.isPending} onClick={() => request.mutate()}>
          {request.isPending ? "Requesting…" : "Request payout"}
        </Button>
      </Card>
      <p className="mt-2 text-sm text-muted-foreground">
        Payments aren&apos;t connected during the beta. A request is recorded and stays pending.
      </p>

      <h2 className="mt-10 text-lg font-semibold">This month so far</h2>
      <Loaded query={earnings} skeleton={<Skeleton className="mt-4 h-80 w-full" />}>
        {(e) => <Month earnings={e} />}
      </Loaded>

      <h2 className="mb-4 mt-10 text-lg font-semibold">What you need for a payout</h2>
      <Loaded query={eligibility} skeleton={<Skeleton className="h-64 w-full" />}>
        {(e) => (
          <ul className="divide-y rounded-lg border bg-card">
            {[
              { label: "Published prompts", ...e.publishedPrompts },
              { label: "Stars", ...e.totalStars },
              { label: "People who ran them", ...e.peopleWhoRan },
              { label: "Days since you joined", ...e.accountAge, current: e.accountAge.currentDays },
              { label: "Credits earned", ...e.totalEarnings },
            ].map(({ label, required, current, met }) => (
              <li key={label} className="flex items-center gap-4 px-4 py-3 text-sm">
                <span className="w-44 shrink-0">{label}</span>
                <span aria-hidden className="hidden h-1.5 flex-1 overflow-hidden rounded-sm bg-muted sm:block">
                  <span className="block h-full bg-foreground/60" style={{ width: `${Math.min(100, (current / required) * 100)}%` }} />
                </span>
                <span className="ml-auto w-24 text-right tabular-nums text-muted-foreground">
                  {formatCount(current)} / {required}
                </span>
                <span className="w-5">{met && <Check className="size-4 text-good" aria-label="Met" />}</span>
              </li>
            ))}
          </ul>
        )}
      </Loaded>

      <h2 className="mb-4 mt-10 text-lg font-semibold">Requests</h2>
      <Loaded query={payouts} skeleton={<RowsSkeleton rows={2} />}>
        {(all) =>
          all.length === 0 ? (
            <EmptyState title="No payout requests yet" />
          ) : (
            <ul className="divide-y rounded-lg border bg-card text-sm">
              {all.map((payout) => {
                const status = STATUS[payout.status] ?? STATUS.pending;
                return (
                  <li key={payout.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="font-medium tabular-nums">{plural(payout.amount, "credit")}</span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <span className="ml-auto text-muted-foreground">{formatDate(payout.createdAt)}</span>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Loaded>
    </Page>
  );
}

function Month({ earnings: { estimate, earningPrompts, people } }: { earnings: Earnings }) {
  const events = Object.keys(EVENTS) as EngagementEvent[];
  return (
    <>
      <p className="mt-1 text-sm text-muted-foreground">
        About <span className="font-medium text-foreground">{plural(estimate, "credit")}</span> from{" "}
        {plural(earningPrompts, "prompt")}, added to your balance once the month ends. The share changes as other creators&apos;
        points come in.
      </p>
      <div className="mt-4 overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="px-4 py-2.5 font-normal">What people did</th>
              <th className="px-4 py-2.5 text-right font-normal">Times</th>
              <th className="px-4 py-2.5 text-right font-normal">Points each</th>
              <th className="px-4 py-2.5 text-right font-normal">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y tabular-nums">
            {events.map((event) => (
              <tr key={event}>
                <th scope="row" className="px-4 py-2.5 text-left font-normal">
                  {EVENTS[event]}
                </th>
                <td className="px-4 py-2.5 text-right">{formatCount(people[event] ?? 0)}</td>
                <td className="px-4 py-2.5 text-right text-muted-foreground">{ENGAGEMENT_POINTS[event]}</td>
                <td className="px-4 py-2.5 text-right">{formatCount((people[event] ?? 0) * ENGAGEMENT_POINTS[event])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Each signed-in person counts once per prompt a month for each of these, and your own use doesn&apos;t count. A prompt starts
        earning once {MIN_PEOPLE} different people have used it that month.
      </p>
    </>
  );
}
