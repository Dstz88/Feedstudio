export interface DesignPreset {
  id: string;
  name: string;
  description: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  border: string;
  defaultFontPairId: FontPairId;
}

export type FontPairId = "editorial-mix" | "modern-sans" | "classic-serif";

export const DESIGN_PRESETS: DesignPreset[] = [
  {
    id: "editorial-cream",
    name: "Kertas Editorial",
    description: "Hangat, bersih, kontras tinggi untuk edukasi & opini",
    background: "#F7F4EE",
    surface: "#ECE6DA",
    text: "#18181B",
    muted: "#52525B",
    accent: "#B45309",
    accentText: "#FFFFFF",
    border: "#D6CFC2",
    defaultFontPairId: "editorial-mix",
  },
  {
    id: "midnight-gold",
    name: "Malam & Emas",
    description: "Gelap elegan dengan aksen emas untuk insight strategis",
    background: "#0F172A",
    surface: "#1E293B",
    text: "#F8FAFC",
    muted: "#CBD5E1",
    accent: "#F59E0B",
    accentText: "#0F172A",
    border: "#334155",
    defaultFontPairId: "editorial-mix",
  },
  {
    id: "forest-sage",
    name: "Botani Hijau",
    description: "Tenang & segar untuk topik produktivitas atau kesehatan",
    background: "#0F2922",
    surface: "#163B31",
    text: "#ECFDF5",
    muted: "#A7F3D0",
    accent: "#34D399",
    accentText: "#064E3B",
    border: "#235347",
    defaultFontPairId: "editorial-mix",
  },
  {
    id: "terracotta-sand",
    name: "Terracotta Hangat",
    description: "Ekspresif & bersahabat untuk cerita atau komunitas",
    background: "#FFF7F2",
    surface: "#FDECE2",
    text: "#2A1810",
    muted: "#6B4433",
    accent: "#C2410C",
    accentText: "#FFFFFF",
    border: "#F3D3C1",
    defaultFontPairId: "classic-serif",
  },
  {
    id: "monochrome-studio",
    name: "Monokrom Studio",
    description: "Minimalis tajam dengan aksen biru langit modern",
    background: "#111113",
    surface: "#1C1C21",
    text: "#FAFAFA",
    muted: "#A1A1AA",
    accent: "#38BDF8",
    accentText: "#09090B",
    border: "#27272A",
    defaultFontPairId: "modern-sans",
  },
  {
    id: "cobalt-clean",
    name: "Akademik Bersih",
    description: "Rapi & terstruktur untuk rangkuman kuliah atau data",
    background: "#F4F7FB",
    surface: "#E6EEF8",
    text: "#0F172A",
    muted: "#475569",
    accent: "#2563EB",
    accentText: "#FFFFFF",
    border: "#CBD5E1",
    defaultFontPairId: "modern-sans",
  },
];

export function getPresetById(presetId: string): DesignPreset {
  return (
    DESIGN_PRESETS.find((p) => p.id === presetId) ?? DESIGN_PRESETS[0]
  );
}
