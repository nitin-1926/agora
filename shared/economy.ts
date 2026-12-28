/** What credits buy: the AI that Agora itself pays for. Playground runs use the visitor's own key. */
export const ENHANCE_COST = 1;
/** Scoring every answer in one run, and ranking them when there are several. */
export const REVIEW_COST = 1;

/** Credits shared out among creators each calendar month (UTC), by engagement points. */
export const MONTHLY_POOL = 10_000;
/** A prompt earns only once this many different people have used it in the month. */
export const MIN_PEOPLE = 10;

/** Points per person, prompt and month. Only signed-in people other than the author count. */
export const ENGAGEMENT_POINTS = {
  run: 15,
  star: 10,
  fork: 10,
  comment: 8,
  copy: 5,
  download: 5,
  share: 3,
  view: 1,
} as const;

export type EngagementEvent = keyof typeof ENGAGEMENT_POINTS;

export const monthOf = (date: Date) => date.toISOString().slice(0, 7);

/** Whole credits per creator. Rounds down, so the pool is never overspent. */
export function sharePool<T extends { score: number }>(creators: T[], pool = MONTHLY_POOL): (T & { amount: number })[] {
  const total = creators.reduce((sum, c) => sum + c.score, 0);
  return creators.map((c) => ({ ...c, amount: total ? Math.floor((c.score * pool) / total) : 0 }));
}
