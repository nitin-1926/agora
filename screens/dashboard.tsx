"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Earnings, PromptCard, UserStats } from "@shared/types";
import { PromptRow } from "@/components/prompt-row";
import { EmptyState, Loaded, Page, PageTitle, RowsSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PROMPT_TYPES, formatCount, plural, type PromptType } from "@/lib/display";

type Day = { date: string; stars: number; runs: number };
type Analytics = {
  dailyStats: Day[];
  topContent: { id: number; title: string; views: number }[];
  typeBreakdown: { type: string; count: number }[];
};

const SERIES = [
  { key: "stars", label: "Stars", color: "hsl(var(--chart-1))" },
  { key: "runs", label: "Runs", color: "hsl(var(--chart-2))" },
] as const;

const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const formatDay = (date: string) => shortDay.format(new Date(date));

export default function DashboardPage() {
  const stats = useQuery<UserStats & { draftCount: number }>({ queryKey: ["/api/dashboard/stats"] });
  const { data: earnings } = useQuery<Earnings>({ queryKey: ["/api/earnings"] });
  const analytics = useQuery<Analytics>({ queryKey: ["/api/dashboard/analytics"] });
  const prompts = useQuery<PromptCard[]>({ queryKey: ["/api/dashboard/prompts"] });

  return (
    <Page>
      <PageTitle hint="How your published prompts are doing">Overview</PageTitle>

      <Loaded query={stats} skeleton={<Skeleton className="h-20 w-full" />}>
        {(s) => (
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 lg:grid-cols-6">
            {(
              [
                ["Stars", s.totalStars],
                ["Forks", s.totalForks],
                ["Runs", s.totalRuns],
                ["Copies", s.totalCopies],
                ["Published", s.promptCount],
                ["Drafts", s.draftCount],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse justify-end bg-card p-4">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-2xl font-semibold tabular-nums tracking-tight">{formatCount(value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Loaded>

      <p className="mt-3 min-h-5 text-sm text-muted-foreground">
        {earnings && (
          <>
            About {plural(earnings.estimate, "credit")} earned this month.{" "}
            <Link href="/payouts" className="text-foreground underline underline-offset-4">
              See how
            </Link>
          </>
        )}
      </p>

      <div className="mt-6">
        <Loaded query={analytics} skeleton={<Skeleton className="h-96 w-full" />}>
          {(a) => (
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="min-w-0 p-5 lg:col-span-2">
                <ActivityChart days={a.dailyStats} />
              </Card>
              <Card className="space-y-8 p-5">
                <BarList
                  title="Most viewed"
                  empty="Views show up once you publish"
                  rows={a.topContent.map((p) => ({ key: p.id, label: p.title, value: p.views, href: `/p/${p.id}` }))}
                />
                <BarList
                  title="What you write"
                  empty="Nothing written yet"
                  rows={a.typeBreakdown.map((t) => ({
                    key: t.type,
                    label: PROMPT_TYPES[t.type as PromptType]?.plural ?? t.type,
                    value: t.count,
                  }))}
                />
              </Card>
            </div>
          )}
        </Loaded>
      </div>

      <div className="mb-3 mt-10 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Recent prompts</h2>
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/prompts">See all</Link>
        </Button>
      </div>
      <Loaded query={prompts} skeleton={<RowsSkeleton rows={3} />}>
        {(all) =>
          all.length ? (
            <ul className="divide-y rounded-lg border bg-card">
              {all.slice(0, 5).map((prompt) => (
                <PromptRow key={prompt.id} prompt={prompt} />
              ))}
            </ul>
          ) : (
            <EmptyState
              title="You haven't written a prompt yet"
              action={
                <Button asChild>
                  <Link href="/create">Write your first prompt</Link>
                </Button>
              }
            >
              Start from scratch, or fork one from the library.
            </EmptyState>
          )
        }
      </Loaded>
    </Page>
  );
}

function ActivityChart({ days }: { days: Day[] }) {
  const total = (key: "stars" | "runs") => days.reduce((sum, day) => sum + day[key], 0);
  return (
    <figure>
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-medium">Last 30 days</h2>
        <ul className="flex gap-4 text-sm">
          {SERIES.map(({ key, label, color }) => (
            <li key={key} className="flex items-center gap-2 text-muted-foreground">
              <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: color }} />
              {label}
              <span className="font-medium tabular-nums text-foreground">{formatCount(total(key))}</span>
            </li>
          ))}
        </ul>
      </figcaption>
      <div aria-hidden>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={days} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
            <XAxis
              dataKey="date"
              tickFormatter={formatDay}
              tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={false}
              minTickGap={48}
            />
            <YAxis
              allowDecimals={false}
              width={32}
              tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: "hsl(var(--muted-foreground))" }} />
            {SERIES.map(({ key, label, color }) => (
              <Area
                key={key}
                type="linear"
                dataKey={key}
                name={label}
                stroke={color}
                fill={color}
                fillOpacity={0.08}
                strokeWidth={2}
                activeDot={{ r: 4, stroke: "hsl(var(--card))", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">Show as a table</summary>
        <div className="mt-2 max-h-60 overflow-y-auto" tabIndex={0}>
          <table className="w-full text-left tabular-nums">
            <thead className="sticky top-0 bg-card text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 text-right font-medium">Stars</th>
                <th className="py-1 text-right font-medium">Runs</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.date} className="border-t">
                  <td className="py-1">{formatDay(day.date)}</td>
                  <td className="py-1 text-right">{day.stars}</td>
                  <td className="py-1 text-right">{day.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

function ChartTooltip({
  active,
  label,
  payload,
}: {
  active?: boolean;
  label?: string;
  payload?: { name: string; value: number; color: string }[];
}) {
  if (!active || !payload || !label) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm shadow-sm">
      <p className="mb-1 text-xs text-muted-foreground">{formatDay(label)}</p>
      {payload.map(({ name, value, color }) => (
        <p key={name} className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: color }} />
          <span className="text-muted-foreground">{name}</span>
          <span className="ml-auto pl-4 font-medium tabular-nums">{value}</span>
        </p>
      ))}
    </div>
  );
}

function BarList({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: { key: string | number; label: string; value: number; href?: string }[];
  empty: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section>
      <h2 className="mb-3 font-medium">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-3 text-sm">
          {rows.map(({ key, label, value, href }) => (
            <li key={key}>
              <div className="flex justify-between gap-3">
                {href ? (
                  <Link href={href} className="truncate underline-offset-4 hover:underline">
                    {label}
                  </Link>
                ) : (
                  <span className="truncate">{label}</span>
                )}
                <span className="tabular-nums text-muted-foreground">{formatCount(value)}</span>
              </div>
              <div aria-hidden className="mt-1.5 h-1.5 rounded-sm bg-muted">
                <div className="h-full rounded-sm bg-foreground/60" style={{ width: `${(value / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
