import type { EngagementEvent } from "./economy";
import type { ProviderId } from "./providers";
import type { Comment, Prompt, PromptRun } from "./schema";

/** The only user fields any other visitor may see. */
export type PublicUser = {
  id: string;
  handle: string | null;
  firstName: string | null;
  lastName: string | null;
  bio: string | null;
  profileImageUrl: string | null;
  bannerUrl: string | null;
  createdAt: Date | string | null;
};

export type SelfUser = PublicUser & { email: string | null };

export type Author = Pick<
  PublicUser,
  "id" | "handle" | "firstName" | "lastName" | "profileImageUrl"
>;

export type UserStats = {
  totalStars: number;
  totalCopies: number;
  totalRuns: number;
  totalViews: number;
  totalForks: number;
  promptCount: number;
  stargazers: number;
};

export type Profile = PublicUser & UserStats;

/** A prompt in a list: no body, no inline image. */
export type PromptCard = Omit<
  Prompt,
  "content" | "coverImage" | "qualityScoreRationale" | "qualityScoredAt"
> & {
  excerpt: string;
  coverUrl: string | null;
  author: Author | null;
};

export type LineageNode = { id: number; title: string; author: Author | null };

export type PromptDetail = Omit<Prompt, "coverImage"> & {
  coverUrl: string | null;
  author: Author | null;
  parent: LineageNode | null;
  /** Creator of the first prompt in the chain, when that isn't the parent's author. */
  origin: Author | null;
  forks: LineageNode[];
};

export type CommentWithUser = Omit<Comment, "content" | "userId"> & {
  content: string | null;
  userId: string | null;
  user: Author | null;
};

export type RunHistoryItem = Omit<PromptRun, "systemPrompt"> & {
  promptTitle: string | null;
};

export type TopCreator = Author & { bio: string | null; totalStars: number; promptCount: number };

export type RunScores = { relevance: number; coherence: number; helpfulness: number };
export type RankedOutput = { key: string; rank: number; overall: number; reasoning: string };

export type ModelInfo = { key: string; label: string; provider: ProviderId };

/** A saved key, without the key. */
export type SavedKey = { provider: ProviderId; lastFour: string; updatedAt: Date | string };

export type Earnings = {
  totalEarnings: number;
  /** This month so far. `estimate` moves as other creators' points come in. */
  estimate: number;
  earningPrompts: number;
  people: Partial<Record<EngagementEvent, number>>;
};
