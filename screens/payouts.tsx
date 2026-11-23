"use client";
import { ENGAGEMENT_POINTS, MIN_PEOPLE, type EngagementEvent } from "@shared/economy";
import type { Earnings } from "@shared/types";
import { type Tone } from "@/components/ui/badge";
import { formatCount, plural } from "@/lib/display";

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