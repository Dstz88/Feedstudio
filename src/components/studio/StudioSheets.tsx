"use client";

import React, { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileArchive,
  Image as ImageIcon,
  Loader2,
  Plus,
  Share2,
  Shuffle,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Project, Slide, SlideRole } from "@/types/domain";
import { useEditorStore } from "@/store/useEditorStore";
import {
  DESIGN_PRESETS,
  FontPairId,
  getPresetById,
} from "@/core/design-engine/presets";
import {
  computeSafeTypographyScale,
  getVariantsForRole,
  LAYOUT_LABELS,
  pickNextLayoutVariant,
  ROLE_LABELS,
} from "@/core/design-engine/layoutEngine";
import { compressAndSaveImageAsset } from "@/core/storage/indexedDbRepo";
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  SlideRenderer,
} from "@/components/renderer/SlideRenderer";
import {
  deliverExportedFile,
  ExportProgress,
  exportSlidesToZip,
  isWebShareFilesSupported,
  renderSlideNodeToPngBlob,
} from "@/core/export/exportEngine";

interface SheetWrapperProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function SheetWrapper({ title, onClose, children }: SheetWrapperProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center">
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-3xl border border-neutral-800 bg-neutral-900 text-neutral-100 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
          <h2 className="text-sm font-extrabold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-800"
            aria-label="Tutup panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 pb-safe">{children}</div>
      </div>
    </div>
  );
}

/* 1. TEXT EDIT SHEET */
export function TextEditSheet({
  slide,
  onClose,
}: {
  slide: Slide;
  onClose: () => void;
}) {
  const updateSlideContent = useEditorStore((s) => s.updateSlideContent);
  const { isDense } = computeSafeTypographyScale(slide.content);
  const bulletsText = (slide.content.bullets ?? []).join("\n");

  return (
    <SheetWrapper title={`Edit Teks — Slide ${slide.order + 1}`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {isDense && (
          <div className="rounded-xl border border-amber-800/60 bg-amber-950/40 p-2.5 text-xs text-amber-200">
            Teks cukup padat. Design Engine otomatis mengecilkan skala font agar
            tetap muat, namun disarankan meringkas agar lebih lega.
          </div>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-neutral-400">Eyebrow / Label</span>
          <input
            type="text"
            value={slide.content.eyebrow ?? ""}
            onChange={(e) =>
              updateSlideContent(slide.id, { eyebrow: e.target.value })
            }
            placeholder="Mis. PRINSIP 01"
            className="min-h-11 rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-neutral-100"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-neutral-400">Judul Utama</span>
          <textarea
            rows={2}
            value={slide.content.heading}
            onChange={(e) =>
              updateSlideContent(slide.id, { heading: e.target.value })
            }
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 font-bold text-neutral-100"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-neutral-400">Subjudul (Opsional)</span>
          <textarea
            rows={2}
            value={slide.content.subheading ?? ""}
            onChange={(e) =>
              updateSlideContent(slide.id, { subheading: e.target.value })
            }
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-neutral-100"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-neutral-400">Isi Paragraf</span>
          <textarea
            rows={3}
            value={slide.content.body ?? ""}
            onChange={(e) =>
              updateSlideContent(slide.id, { body: e.target.value })
            }
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-neutral-100"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-neutral-400">
            Daftar Poin / Bullets (1 baris = 1 poin)
          </span>
          <textarea
            rows={3}
            value={bulletsText}
            onChange={(e) => {
              const lines = e.target.value
                .split("\n")
                .map((l) => l.trim())
                .filter(Boolean);
              updateSlideContent(slide.id, {
                bullets: lines.length > 0 ? lines : undefined,
              });
            }}
            placeholder="Poin pertama&#10;Poin kedua"
            className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-neutral-100"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-neutral-400">
            Kalimat Sorotan / Tombol CTA
          </span>
          <input
            type="text"
            value={slide.content.highlightPhrase ?? ""}
            onChange={(e) =>
              updateSlideContent(slide.id, { highlightPhrase: e.target.value })
            }
            className="min-h-11 rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-neutral-100"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-neutral-400">Catatan Footer</span>
          <input
            type="text"
            value={slide.content.footerNote ?? ""}
            onChange={(e) =>
              updateSlideContent(slide.id, { footerNote: e.target.value })
            }
            placeholder="Geser →"
            className="min-h-11 rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-neutral-100"
          />
        </label>
      </div>
    </SheetWrapper>
  );
}

/* 2. LAYOUT SHEET */
export function LayoutSheet({
  slide,
  onClose,
}: {
  slide: Slide;
  onClose: () => void;
}) {
  const updateSlideLayout = useEditorStore((s) => s.updateSlideLayout);
  const updateSlideStyleOverride = useEditorStore(
    (s) => s.updateSlideStyleOverride
  );
  const variants = getVariantsForRole(slide.role);

  return (
    <SheetWrapper title={`Layout — Slide ${slide.order + 1}`} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div>
          <span className="mb-1.5 block text-xs font-bold text-neutral-400">
            Peran Slide
          </span>
          <select
            value={slide.role}
            onChange={(e) => {
              const newRole = e.target.value as SlideRole;
              const firstVar = getVariantsForRole(newRole)[0];
              updateSlideLayout(slide.id, newRole, firstVar);
            }}
            className="min-h-11 w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-neutral-100"
          >
            {Object.entries(ROLE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-400">
              Variasi Komposisi
            </span>
            <button
              type="button"
              onClick={() =>
                updateSlideLayout(
                  slide.id,
                  slide.role,
                  pickNextLayoutVariant(slide.role, slide.layoutVariant)
                )
              }
              className="flex min-h-9 items-center gap-1.5 rounded-lg bg-amber-500/15 px-2.5 text-xs font-bold text-amber-300"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Acak Komposisi Rapi
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {variants.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => updateSlideLayout(slide.id, slide.role, v)}
                className={`flex min-h-11 items-center justify-between rounded-xl border px-3.5 text-xs font-bold ${
                  slide.layoutVariant === v
                    ? "border-amber-500 bg-amber-500/10 text-amber-200"
                    : "border-neutral-800 bg-neutral-950 text-neutral-300"
                }`}
              >
                <span>{LAYOUT_LABELS[v] ?? v}</span>
                {slide.layoutVariant === v && (
                  <CheckCircle2 className="h-4 w-4 text-amber-400" />
                )}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-bold text-neutral-400">
            Perataan Teks Slide Ini
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(["left", "center"] as const).map((align) => (
              <button
                key={align}
                type="button"
                onClick={() =>
                  updateSlideStyleOverride(slide.id, { textAlign: align })
                }
                className={`min-h-11 rounded-xl border text-xs font-bold ${
                  (slide.styleOverride?.textAlign ?? "left") === align
                    ? "border-amber-500 bg-amber-500/10 text-amber-200"
                    : "border-neutral-800 bg-neutral-950 text-neutral-300"
                }`}
              >
                {align === "left" ? "Rata Kiri" : "Rata Tengah"}
              </button>
            ))}
          </div>
        </div>
      </div>
    </SheetWrapper>
  );
}

/* 3. THEME & MEDIA SHEET */
export function ThemeSheet({
  project,
  slide,
  onClose,
}: {
  project: Project;
  slide: Slide;
  onClose: () => void;
}) {
  const updateProjectPreset = useEditorStore((s) => s.updateProjectPreset);
  const updateProjectThemeOverrides = useEditorStore(
    (s) => s.updateProjectThemeOverrides
  );
  const updateProjectBrandMeta = useEditorStore(
    (s) => s.updateProjectBrandMeta
  );
  const updateSlideMedia = useEditorStore((s) => s.updateSlideMedia);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [mediaErr, setMediaErr] = useState<string | null>(null);

  const preset = getPresetById(project.presetId);
  const currentBg =
    project.themeOverrides.backgroundColor ?? preset.background;
  const currentAccent = project.themeOverrides.accentColor ?? preset.accent;
  const currentText = project.themeOverrides.textColor ?? preset.text;

  const handleUploadBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMediaErr(null);
    try {
      const record = await compressAndSaveImageAsset(project.id, file);
      const objUrl = URL.createObjectURL(record.blob);
      updateSlideMedia(
        slide.id,
        { assetId: record.id, fit: "cover", overlayOpacity: 0.62 },
        objUrl
      );
    } catch (err) {
      setMediaErr(
        err instanceof Error ? err.message : "Gagal memproses gambar latar."
      );
    }
  };

  return (
    <SheetWrapper title="Tema, Warna & Gambar Latar" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div>
          <span className="mb-2 block text-xs font-bold text-neutral-400">
            Preset Kurasi (6 Pilihan)
          </span>
          <div className="grid grid-cols-2 gap-2">
            {DESIGN_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => updateProjectPreset(p.id)}
                className={`flex min-h-11 items-center gap-2 rounded-xl border p-2.5 text-left ${
                  project.presetId === p.id
                    ? "border-amber-500 bg-neutral-800"
                    : "border-neutral-800 bg-neutral-950"
                }`}
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-neutral-700"
                  style={{ backgroundColor: p.background }}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: p.accent }}
                  />
                </span>
                <span className="truncate text-xs font-bold">{p.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-neutral-400">Latar</span>
            <input
              type="color"
              value={currentBg}
              onChange={(e) =>
                updateProjectThemeOverrides({ backgroundColor: e.target.value })
              }
              className="h-11 w-full cursor-pointer rounded-xl border border-neutral-800 bg-neutral-950 p-1"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-neutral-400">Teks</span>
            <input
              type="color"
              value={currentText}
              onChange={(e) =>
                updateProjectThemeOverrides({ textColor: e.target.value })
              }
              className="h-11 w-full cursor-pointer rounded-xl border border-neutral-800 bg-neutral-950 p-1"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-neutral-400">Aksen</span>
            <input
              type="color"
              value={currentAccent}
              onChange={(e) =>
                updateProjectThemeOverrides({ accentColor: e.target.value })
              }
              className="h-11 w-full cursor-pointer rounded-xl border border-neutral-800 bg-neutral-950 p-1"
            />
          </label>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-bold text-neutral-400">
            Pasangan Tipografi
          </span>
          <select
            value={project.themeOverrides.fontPairId ?? preset.defaultFontPairId}
            onChange={(e) =>
              updateProjectThemeOverrides({
                fontPairId: e.target.value as FontPairId,
              })
            }
            className="min-h-11 w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-neutral-100"
          >
            <option value="editorial-mix">Editorial (Playfair + Jakarta)</option>
            <option value="modern-sans">Modern Bersih (Plus Jakarta Sans)</option>
            <option value="classic-serif">Klasik Serif (Playfair Display)</option>
          </select>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-neutral-400">
            Handle Brand / Akun
          </span>
          <input
            type="text"
            value={project.brandMeta.handle ?? ""}
            onChange={(e) => updateProjectBrandMeta({ handle: e.target.value })}
            placeholder="@username"
            className="min-h-11 rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-neutral-100"
          />
        </label>

        <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-300">
              Gambar Latar Slide {slide.order + 1}
            </span>
            {slide.mediaRef && (
              <button
                type="button"
                onClick={() => updateSlideMedia(slide.id, undefined)}
                className="text-xs font-bold text-red-400"
              >
                Hapus Gambar
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-700 bg-neutral-900 text-xs font-bold text-neutral-200"
          >
            <Upload className="h-4 w-4" />
            {slide.mediaRef ? "Ganti Gambar Latar" : "Unggah Gambar Latar"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleUploadBg}
            className="hidden"
          />
          {mediaErr && (
            <p className="mt-2 text-xs text-red-400">{mediaErr}</p>
          )}
        </div>
      </div>
    </SheetWrapper>
  );
}

/* 4. SLIDE MANAGER SHEET */
export function SlideManagerSheet({
  project,
  activeSlideIndex,
  onClose,
}: {
  project: Project;
  activeSlideIndex: number;
  onClose: () => void;
}) {
  const setActiveSlideIndex = useEditorStore((s) => s.setActiveSlideIndex);
  const addSlide = useEditorStore((s) => s.addSlide);
  const duplicateSlide = useEditorStore((s) => s.duplicateSlide);
  const deleteSlide = useEditorStore((s) => s.deleteSlide);
  const reorderSlide = useEditorStore((s) => s.reorderSlide);

  return (
    <SheetWrapper
      title={`Kelola Slide (${project.slides.length})`}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => addSlide(activeSlideIndex)}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 text-xs font-extrabold text-neutral-950"
        >
          <Plus className="h-4 w-4" />
          Tambah Slide Baru Setelah Slide {activeSlideIndex + 1}
        </button>

        <div className="flex flex-col gap-2">
          {project.slides.map((s, idx) => (
            <div
              key={s.id}
              className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                idx === activeSlideIndex
                  ? "border-amber-500 bg-amber-500/10"
                  : "border-neutral-800 bg-neutral-950"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveSlideIndex(idx);
                  onClose();
                }}
                className="min-w-0 flex-1 text-left"
              >
                <p className="text-[11px] font-bold text-amber-400">
                  Slide {idx + 1} • {ROLE_LABELS[s.role]}
                </p>
                <p className="truncate text-xs font-semibold text-neutral-100">
                  {s.content.heading}
                </p>
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => reorderSlide(idx, idx - 1)}
                  className="flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-neutral-800 text-neutral-300 disabled:opacity-30"
                  aria-label="Naikkan slide"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === project.slides.length - 1}
                  onClick={() => reorderSlide(idx, idx + 1)}
                  className="flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-neutral-800 text-neutral-300 disabled:opacity-30"
                  aria-label="Turunkan slide"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateSlide(s.id)}
                  className="flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-neutral-800 text-neutral-300"
                  aria-label="Duplikasi slide"
                >
                  <Copy className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={project.slides.length <= 1}
                  onClick={() => deleteSlide(s.id)}
                  className="flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-neutral-800 text-red-400 disabled:opacity-30"
                  aria-label="Hapus slide"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </SheetWrapper>
  );
}

/* 5. FULLSCREEN CAROUSEL PREVIEW */
export function FullscreenCarouselPreview({
  project,
  assetUrls,
  initialIndex,
  onClose,
}: {
  project: Project;
  assetUrls: Record<string, string>;
  initialIndex: number;
  onClose: () => void;
}) {
  const [idx, setIdx] = useState(initialIndex);
  const slide = project.slides[idx] ?? project.slides[0];
  const scale =
    typeof window !== "undefined"
      ? Math.min(390, window.innerWidth - 32) / LOGICAL_WIDTH
      : 0.34;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-black px-4 pt-safe pb-safe">
      <div className="flex items-center justify-between py-2">
        <span className="text-xs font-bold text-neutral-300">
          Preview 4:5 • Slide {idx + 1} / {project.slides.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-neutral-900 text-neutral-200"
          aria-label="Tutup preview"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="my-auto flex items-center justify-center">
        <div
          className="overflow-hidden rounded-2xl border border-neutral-800 shadow-2xl"
          style={{
            width: `${Math.round(LOGICAL_WIDTH * scale)}px`,
            height: `${Math.round(LOGICAL_HEIGHT * scale)}px`,
          }}
        >
          <div
            style={{
              width: `${LOGICAL_WIDTH}px`,
              height: `${LOGICAL_HEIGHT}px`,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            <SlideRenderer
              project={project}
              slide={slide}
              mediaUrl={
                slide.mediaRef ? assetUrls[slide.mediaRef.assetId] : undefined
              }
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 py-3">
        <button
          type="button"
          disabled={idx === 0}
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-neutral-900 text-neutral-200 disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex gap-1.5">
          {project.slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setIdx(i)}
              className={`h-2 rounded-full transition-all ${
                i === idx ? "w-6 bg-amber-500" : "w-2 bg-neutral-700"
              }`}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>

        <button
          type="button"
          disabled={idx === project.slides.length - 1}
          onClick={() =>
            setIdx((i) => Math.min(project.slides.length - 1, i + 1))
          }
          className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-neutral-900 text-neutral-200 disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

/* 6. EXPORT CENTER SHEET */
export function ExportCenterSheet({
  project,
  activeSlide,
  getOffscreenNode,
  onClose,
}: {
  project: Project;
  activeSlide: Slide;
  getOffscreenNode: (slide: Slide) => Promise<HTMLElement>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const canShare = isWebShareFilesSupported("slide.png", "image/png");

  const handleExportSingle = async () => {
    setBusy(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const node = await getOffscreenNode(activeSlide);
      const blob = await renderSlideNodeToPngBlob(node);
      const orderStr = String(activeSlide.order + 1).padStart(2, "0");
      const filename = `${orderStr}-${activeSlide.role}.png`;
      const method = await deliverExportedFile(blob, filename);
      setMessage(
        method === "shared"
          ? "Share Sheet terbuka. Pilih Simpan Gambar ke Photos."
          : `PNG ${filename} (1080 × 1350 px) berhasil diunduh.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengekspor PNG slide."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportZip = async () => {
    setBusy(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const { zipBlob, filename } = await exportSlidesToZip(
        project.slides,
        project.title,
        getOffscreenNode,
        (prog) => setProgress(prog)
      );
      await deliverExportedFile(zipBlob, filename);
      setMessage(
        `ZIP ${project.slides.length} slide berhasil dibuat (${filename}). Di iPhone, file ZIP tersimpan di aplikasi Files.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengekspor ZIP."
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <SheetWrapper title="Export Carousel (1080 × 1350 px)" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={handleExportSingle}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-neutral-950 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : canShare ? (
            <Share2 className="h-4 w-4" />
          ) : (
            <ImageIcon className="h-4 w-4" />
          )}
          {canShare
            ? `Simpan Slide ${activeSlide.order + 1} ke Foto / Bagikan`
            : `Unduh PNG Slide ${activeSlide.order + 1}`}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={handleExportZip}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-neutral-700 bg-neutral-800 px-4 text-sm font-bold text-neutral-100 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileArchive className="h-4 w-4" />
          )}
          Export Semua Slide ({project.slides.length} PNG → ZIP)
        </button>

        {progress && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-3">
            <div className="mb-1.5 flex justify-between text-xs text-neutral-300">
              <span>{progress.label}</span>
              <span className="font-mono">
                {progress.current}/{progress.total}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-800">
              <div
                className="h-full bg-amber-500 transition-all"
                style={{
                  width: `${Math.round(
                    (progress.current / progress.total) * 100
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {message && (
          <div className="rounded-xl border border-emerald-800 bg-emerald-950/50 p-3 text-xs text-emerald-200">
            {message}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-red-800 bg-red-950/50 p-3 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <p className="flex items-center gap-1.5 text-[11px] text-neutral-400">
          <Download className="h-3.5 w-3.5 shrink-0" />
          Setiap PNG dirender tepat pada dimensi 1080 × 1350 px (rasio 4:5).
        </p>
      </div>
    </SheetWrapper>
  );
}
