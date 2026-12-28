import { z } from "zod";

export const MAX_CONTENT = 20_000;
export const MAX_TAGS = 5;

const tags = z
  .array(
    z
      .string()
      .max(50)
      .transform((t) => t.toLowerCase().replace(/<[^>]*>/g, "").trim())
      .pipe(z.string().min(1))
  )
  .transform((t) => [...new Set(t)])
  .pipe(z.array(z.string()).max(MAX_TAGS, `Use at most ${MAX_TAGS} tags`));

/** An image the browser has already resized, stored inline. */
const inlineImage = (maxChars: number) =>
  z
    .string()
    .max(maxChars, "Image is too large")
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Upload a JPEG, PNG or WebP image")
    .nullable();

const promptFields = {
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(300),
  content: z.string().max(MAX_CONTENT, `Keep it under ${MAX_CONTENT.toLocaleString("en-US")} characters`),
  type: z.enum(["prompt", "persona", "rules"]),
  tags,
  status: z.enum(["draft", "published"]),
  coverImage: inlineImage(500_000),
};

export const createPromptSchema = z.object({
  ...promptFields,
  description: promptFields.description.default(""),
  content: promptFields.content.default(""),
  type: promptFields.type.default("prompt"),
  tags: tags.default([]),
  status: promptFields.status.default("draft"),
  coverImage: promptFields.coverImage.optional(),
});

export const updatePromptSchema = z.object(promptFields).partial();

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,40}$/, "Use 3-40 lowercase letters, digits or underscores");

const name = z.string().trim().max(60).transform((s) => s || null);

export const profileSchema = z
  .object({
    handle: handleSchema,
    bio: z.string().trim().max(280).transform((s) => s || null),
    bannerUrl: z
      .string()
      .trim()
      .max(2048)
      .refine((s) => !s || /^https:\/\/\S+$/.test(s), "Use an https:// image address")
      .transform((s) => s || null)
      .nullable(),
    firstName: name,
    lastName: name,
    profileImageUrl: inlineImage(80_000),
  })
  .partial();

export const commentSchema = z.object({
  content: z.string().trim().min(1, "Write something first").max(2000),
  parentId: z.number().int().positive().nullish(),
});

export const collectionNameSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
});
