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