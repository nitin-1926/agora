"use client";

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