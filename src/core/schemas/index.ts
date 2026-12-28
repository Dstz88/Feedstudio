import { z } from "zod";

export const MAX_AI_INPUT_CHARS = 20_000;
export const MIN_SLIDES = 4;
export const MAX_SLIDES = 10;
export const CURRENT_SCHEMA_VERSION = 1;

export const slideRoleSchema = z.enum([
  "cover",
  "key_point",
  "list",
  "comparison",
  "quote",
  "summary",
  "cta",
]);

export const toneStyleSchema = z.enum([
  "edukatif",
  "profesional",
  "santai",
  "persuasif",
  "storytelling",
]);

export const aiProviderSchema = z.enum(["gemini", "ninerouter"]);

export const planRequestSchema = z.object({
  sourceText: z
    .string()
    .trim()
    .min(20, "Materi minimal 20 karakter agar AI dapat menyusun slide.")
    .max(
      MAX_AI_INPUT_CHARS,
      `Teks sumber melebihi batas maksimum ${MAX_AI_INPUT_CHARS.toLocaleString("id-ID")} karakter.`
    ),
  slideCount: z
    .number()
    .int()
    .min(MIN_SLIDES, `Jumlah slide minimal ${MIN_SLIDES}.`)
    .max(MAX_SLIDES, `Jumlah slide maksimal ${MAX_SLIDES}.`),
  tone: toneStyleSchema,
  audience: z.string().trim().max(120).optional(),
  goal: z.string().trim().max(160).optional(),
  provider: aiProviderSchema.optional(),
  model: z.string().trim().max(120).optional(),
});

export const plannedSlideSchema = z.object({
  role: slideRoleSchema,
  eyebrow: z.string().trim().max(60).optional(),
  heading: z.string().trim().min(2).max(160),
  subheading: z.string().trim().max(240).optional(),
  body: z.string().trim().max(550).optional(),
  bullets: z.array(z.string().trim().min(1).max(200)).max(6).optional(),
  highlightPhrase: z.string().trim().max(180).optional(),
  footerNote: z.string().trim().max(100).optional(),
});

export const aiPlanResultSchema = z.object({
  projectTitle: z.string().trim().min(2).max(120),
  slides: z.array(plannedSlideSchema).min(MIN_SLIDES).max(MAX_SLIDES),
});

export const slideSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(0),
  role: slideRoleSchema,
  layoutVariant: z.string().min(1),
  compositionSeed: z.number(),
  content: z.object({
    eyebrow: z.string().optional(),
    heading: z.string().min(1),
    subheading: z.string().optional(),
    body: z.string().optional(),
    bullets: z.array(z.string()).optional(),
    highlightPhrase: z.string().optional(),
    footerNote: z.string().optional(),
  }),
  mediaRef: z
    .object({
      assetId: z.string().min(1),
      fit: z.enum(["cover", "contain"]),
      overlayOpacity: z.number().min(0).max(1),
    })
    .optional(),
  styleOverride: z
    .object({
      backgroundColor: z.string().optional(),
      textColor: z.string().optional(),
      accentColor: z.string().optional(),
      textAlign: z.enum(["left", "center"]).optional(),
      density: z.enum(["comfortable", "compact"]).optional(),
    })
    .optional(),
});

export const projectSchema = z.object({
  id: z.string().min(1),
  schemaVersion: z.number().int().min(1),
  title: z.string().min(1),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  sourceMeta: z.object({
    type: z.enum(["text", "txt", "md", "docx", "pdf"]),
    fileName: z.string().optional(),
    charCount: z.number().int().min(0),
  }),
  sourceExcerpt: z.string(),
  presetId: z.string().min(1),
  themeOverrides: z.object({
    primaryColor: z.string().optional(),
    backgroundColor: z.string().optional(),
    textColor: z.string().optional(),
    accentColor: z.string().optional(),
    fontPairId: z.string().optional(),
  }),
  brandMeta: z.object({
    handle: z.string().optional(),
    seriesLabel: z.string().optional(),
    showSlideNumber: z.boolean(),
    showSwipeIndicator: z.boolean(),
  }),
  slides: z.array(slideSchema).min(1),
});

export const backupBundleSchema = z.object({
  format: z.literal("feedstudio-backup"),
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string().min(1),
  projects: z.array(projectSchema),
  assets: z
    .array(
      z.object({
        id: z.string().min(1),
        projectId: z.string().min(1),
        mimeType: z.string().min(1),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
        dataUrl: z.string().startsWith("data:"),
      })
    )
    .optional(),
});
