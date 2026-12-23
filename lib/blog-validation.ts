import { z } from "zod";
import { sanitizeBlogHtml } from "./blog-sanitize";

const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const blogSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title must be at most 200 characters"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Slug is required")
    .max(120, "Slug must be at most 120 characters")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers and single hyphens"),
  content: z.string().min(1, "Content is required").transform(sanitizeBlogHtml),
  excerpt: z.preprocess(emptyToUndefined, z.string().trim().max(500, "Excerpt must be at most 500 characters").optional()),
  metaTitle: z.preprocess(emptyToUndefined, z.string().trim().max(70, "Meta title must be at most 70 characters").optional()),
  metaDescription: z.preprocess(emptyToUndefined, z.string().trim().max(160, "Meta description must be at most 160 characters").optional()),
  coverImage: z.preprocess(
    emptyToUndefined,
    z.string().trim().url("Cover image must be a valid URL").refine((u) => /^https?:\/\//i.test(u), "Cover image must be an http(s) URL").optional()
  ),
  tags: z
    .array(z.string().trim().min(1).max(40))
    .max(10, "At most 10 tags")
    .default([])
    .transform((t) => [...new Set(t.map((x) => x.toLowerCase()))]),
});
