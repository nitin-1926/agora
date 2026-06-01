import type { Prompt } from "./schema";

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

/** A prompt in a list: no body, no inline image. */
export type PromptCard = Omit<
  Prompt,
  "content" | "coverImage" | "qualityScoreRationale" | "qualityScoredAt"
> & {
  excerpt: string;
  coverUrl: string | null;
  author: Author | null;
};