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