import {
  PlannedSlideOutline,
  Slide,
  SlideContent,
  SlideRole,
} from "@/types/domain";

export const ROLE_LAYOUT_VARIANTS: Record<SlideRole, string[]> = {
  cover: ["cover-editorial-split", "cover-centered-serif", "cover-bold-badge"],
  key_point: ["key-point-split", "key-point-card", "key-point-minimal"],
  list: ["list-numbered-cards", "list-clean-rows", "list-accent-pills"],
  comparison: ["comparison-two-col", "comparison-stacked"],
  quote: ["quote-serif-card", "quote-editorial-bar"],
  summary: ["summary-checklist-card", "summary-grid-highlights"],
  cta: ["cta-bold-pill", "cta-centered-editorial"],
};

export const LAYOUT_LABELS: Record<string, string> = {
  "cover-editorial-split": "Cover Editorial",
  "cover-centered-serif": "Cover Terpusat Serif",
  "cover-bold-badge": "Cover Lencana Tegas",
  "key-point-split": "Poin dengan Kutipan",
  "key-point-card": "Poin Kartu Fokus",
  "key-point-minimal": "Poin Minimalis",
  "list-numbered-cards": "Daftar Kartu Bernomor",
  "list-clean-rows": "Daftar Baris Rapi",
  "list-accent-pills": "Daftar Sorotan",
  "comparison-two-col": "Perbandingan 2 Kolom",
  "comparison-stacked": "Perbandingan Bertumpuk",
  "quote-serif-card": "Kutipan Kartu Serif",
  "quote-editorial-bar": "Kutipan Garis Editorial",
  "summary-checklist-card": "Ringkasan Checklist",
  "summary-grid-highlights": "Ringkasan Sorotan",
  "cta-bold-pill": "CTA Tombol Tegas",
  "cta-centered-editorial": "CTA Terpusat",
};

export const ROLE_LABELS: Record<SlideRole, string> = {
  cover: "Cover / Hook",
  key_point: "Poin Utama",
  list: "Daftar / Poin",
  comparison: "Perbandingan",
  quote: "Kutipan / Highlight",
  summary: "Ringkasan",
  cta: "Penutup / CTA",
};

export function getVariantsForRole(role: SlideRole): string[] {
  return ROLE_LAYOUT_VARIANTS[role] ?? ROLE_LAYOUT_VARIANTS.key_point;
}

/**
 * Menetapkan layout variant untuk rangkaian slide dengan aturan anti-monoton:
 * tidak mengulang layoutVariant yang identik secara berturut-turut bila tersedia opsi lain.
 */
export function buildDesignedSlides(outlines: PlannedSlideOutline[]): Slide[] {
  let prevVariant = "";

  return outlines.map((outline, index) => {
    const candidates = getVariantsForRole(outline.role);
    const nonRepeating = candidates.filter((v) => v !== prevVariant);
    const pool = nonRepeating.length > 0 ? nonRepeating : candidates;
    const chosen = pool[index % pool.length];
    prevVariant = chosen;

    return {
      id: crypto.randomUUID(),
      order: index,
      role: outline.role,
      layoutVariant: chosen,
      compositionSeed: index * 37 + 11,
      content: {
        eyebrow: outline.eyebrow,
        heading: outline.heading,
        subheading: outline.subheading,
        body: outline.body,
        bullets: outline.bullets,
        highlightPhrase: outline.highlightPhrase,
        footerNote: outline.footerNote,
      },
    };
  });
}

export function pickNextLayoutVariant(
  role: SlideRole,
  currentVariant: string
): string {
  const candidates = getVariantsForRole(role);
  const idx = candidates.indexOf(currentVariant);
  return candidates[(idx + 1) % candidates.length];
}

/**
 * Menghitung skala tipografi aman agar teks panjang tidak terpotong di kanvas 1080x1350,
 * tetap menjaga ukuran body minimal >= 26px.
 */
export function computeSafeTypographyScale(content: SlideContent): {
  headingScale: number;
  bodyScale: number;
  isDense: boolean;
} {
  const headingLen = content.heading?.length ?? 0;
  const bodyLen =
    (content.body?.length ?? 0) +
    (content.subheading?.length ?? 0) +
    (content.bullets?.join(" ").length ?? 0);

  let headingScale = 1;
  if (headingLen > 85) headingScale = 0.8;
  else if (headingLen > 55) headingScale = 0.9;

  let bodyScale = 1;
  if (bodyLen > 340) bodyScale = 0.84;
  else if (bodyLen > 220) bodyScale = 0.92;

  const isDense = headingLen > 95 || bodyLen > 360 || (content.bullets?.length ?? 0) > 4;

  return { headingScale, bodyScale, isDense };
}
