export type SourceType = "text" | "txt" | "md" | "docx" | "pdf";

export type SlideRole =
  | "cover"
  | "key_point"
  | "list"
  | "comparison"
  | "quote"
  | "summary"
  | "cta";

export type ToneStyle =
  | "edukatif"
  | "profesional"
  | "santai"
  | "persuasif"
  | "storytelling";

export interface WorkspaceMeta {
  schemaVersion: number;
  defaultHandle?: string;
  lastOpenedProjectId?: string;
}

export interface SlideContent {
  eyebrow?: string;
  heading: string;
  subheading?: string;
  body?: string;
  bullets?: string[];
  highlightPhrase?: string;
  footerNote?: string;
}

export interface SlideMediaRef {
  assetId: string;
  fit: "cover" | "contain";
  overlayOpacity: number;
}

export interface SlideStyleOverride {
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
  textAlign?: "left" | "center";
  density?: "comfortable" | "compact";
}

export interface Slide {
  id: string;
  order: number;
  role: SlideRole;
  layoutVariant: string;
  compositionSeed: number;
  content: SlideContent;
  mediaRef?: SlideMediaRef;
  styleOverride?: SlideStyleOverride;
}

export interface ProjectSourceMeta {
  type: SourceType;
  fileName?: string;
  charCount: number;
}

export interface ProjectThemeOverrides {
  primaryColor?: string;
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
  fontPairId?: string;
}

export interface ProjectBrandMeta {
  handle?: string;
  seriesLabel?: string;
  showSlideNumber: boolean;
  showSwipeIndicator: boolean;
}

export interface Project {
  id: string;
  schemaVersion: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  sourceMeta: ProjectSourceMeta;
  sourceExcerpt: string;
  presetId: string;
  themeOverrides: ProjectThemeOverrides;
  brandMeta: ProjectBrandMeta;
  slides: Slide[];
}

export interface AssetRecord {
  id: string;
  projectId: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  blob: Blob;
}

export interface BackupAssetEntry {
  id: string;
  projectId: string;
  mimeType: string;
  width: number;
  height: number;
  dataUrl: string;
}

export interface BackupBundle {
  format: "feedstudio-backup";
  schemaVersion: number;
  exportedAt: string;
  projects: Project[];
  assets?: BackupAssetEntry[];
}

export interface PlannedSlideOutline {
  role: SlideRole;
  eyebrow?: string;
  heading: string;
  subheading?: string;
  body?: string;
  bullets?: string[];
  highlightPhrase?: string;
  footerNote?: string;
}

export interface AIPlanResult {
  projectTitle: string;
  slides: PlannedSlideOutline[];
}

export type SaveStatus = "idle" | "saving" | "saved" | "error" | "quota_exceeded";
