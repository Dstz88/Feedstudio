export type SlideRole =
  | "cover"
  | "key_point"
  | "list"
  | "comparison"
  | "quote"
  | "summary"
  | "cta";

export type LayoutVariant =
  | "cover-editorial"
  | "key-point-split"
  | "list-numbered"
  | "comparison-two-col"
  | "quote-serif"
  | "summary-card"
  | "cta-bold";

export interface SlidePalette {
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  border: string;
}

export interface SpikeSlide {
  id: string;
  order: number;
  role: SlideRole;
  layoutVariant: LayoutVariant;
  palette: SlidePalette;
  eyebrow?: string;
  heading: string;
  subheading?: string;
  body?: string;
  bullets?: string[];
  highlightPhrase?: string;
  footerNote?: string;
  backgroundImageUrl?: string;
  overlayOpacity?: number;
}

export interface SingleExportResult {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
  durationMs: number;
}

export interface ZipExportProgress {
  current: number;
  total: number;
  label: string;
}

export interface ZipExportResult {
  zipBlob: Blob;
  filename: string;
  durationMs: number;
  slideResults: Array<{
    order: number;
    filename: string;
    width: number;
    height: number;
    sizeKb: number;
  }>;
}
