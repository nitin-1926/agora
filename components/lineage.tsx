import type { Author } from "@shared/types";

export type LineageItem = {
  id: number;
  title: string;
  author: Author | null;
  current?: boolean;
  forks?: LineageItem[];
};