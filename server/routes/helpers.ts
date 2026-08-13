import { z } from "zod";

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,40}$/, "Use 3-40 lowercase letters, digits or underscores");

export const commentSchema = z.object({
  content: z.string().trim().min(1, "Write something first").max(2000),
  parentId: z.number().int().positive().nullish(),
});

export const collectionNameSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
});