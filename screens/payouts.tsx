"use client";
import { type EngagementEvent } from "@shared/economy";
import { type Tone } from "@/components/ui/badge";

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