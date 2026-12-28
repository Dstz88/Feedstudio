"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  LayoutGrid,
  Layers,
  Palette,
  Redo2,
  Share,
  Type,
  Undo2,
} from "lucide-react";
import { getProject } from "@/core/storage/indexedDbRepo";
import {
  createBackupBundle,
  downloadBackupFile,
} from "@/core/storage/backupService";
import { useEditorStore } from "@/store/useEditorStore";
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  SlideRenderer,
} from "@/components/renderer/SlideRenderer";
import { Slide } from "@/types/domain";
import {
  ExportCenterSheet,
  FullscreenCarouselPreview,
  LayoutSheet,
  SlideManagerSheet,
  TextEditSheet,
  ThemeSheet,
} from "@/components/studio/StudioSheets";

type ActiveSheet =
  | "none"
  | "text"
  | "layout"
  | "theme"
  | "slides"
  | "preview"
  | "export";

function StudioEditorInner() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId;

  const project = useEditorStore((s) => s.project);
  const past = useEditorStore((s) => s.past);
  const future = useEditorStore((s) => s.future);
  const activeSlideIndex = useEditorStore((s) => s.activeSlideIndex);
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const saveErrorMessage = useEditorStore((s) => s.saveErrorMessage);
  const assetUrls = useEditorStore((s) => s.assetUrls);

  const loadProjectIntoStore = useEditorStore((s) => s.loadProjectIntoStore);
  const clearStore = useEditorStore((s) => s.clearStore);
  const setActiveSlideIndex = useEditorStore((s) => s.setActiveSlideIndex);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>("none");
  const [previewScale, setPreviewScale] = useState(0.32);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  // Offscreen node untuk ExportEngine
  const [offscreenSlide, setOffscreenSlide] = useState<Slide | null>(null);
  const offscreenRef = useRef<HTMLDivElement | null>(null);
  const offscreenResolverRef = useRef<((node: HTMLElement) => void) | null>(
    null
  );

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    getProject(projectId)
      .then((found) => {
        if (!found) {
          setNotFound(true);
        } else {
          loadProjectIntoStore(found);
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));

    return () => {
      clearStore();
    };
  }, [projectId, loadProjectIntoStore, clearStore]);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const updateScale = () => {
      if (el.clientWidth > 0) {
        setPreviewScale(el.clientWidth / LOGICAL_WIDTH);
      }
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [project]);

  useEffect(() => {
    if (offscreenSlide && offscreenResolverRef.current && offscreenRef.current) {
      const resolve = offscreenResolverRef.current;
      offscreenResolverRef.current = null;
      requestAnimationFrame(() => {
        if (offscreenRef.current) {
          resolve(offscreenRef.current);
        }
      });
    }
  }, [offscreenSlide]);

  const getOffscreenNode = useCallback((slide: Slide): Promise<HTMLElement> => {
    return new Promise((resolve) => {
      offscreenResolverRef.current = resolve;
      setOffscreenSlide(slide);
    });
  }, []);

  const handleEmergencyBackup = async () => {
    if (!project) return;
    const { jsonString } = await createBackupBundle({
      projectId: project.id,
      includeAssets: true,
    });
    downloadBackupFile(jsonString, `backup-darurat-${project.id.slice(0, 8)}.feedstudio.json`);
  };

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-neutral-950 text-sm text-neutral-400">
        Memuat Studio…
      </main>
    );
  }

  if (notFound || !project) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-neutral-950 px-6 text-center text-neutral-100">
        <p className="text-base font-bold">Project tidak ditemukan</p>
        <Link
          href="/projects"
          className="flex min-h-11 items-center rounded-xl bg-amber-500 px-4 text-sm font-bold text-neutral-950"
        >
          Kembali ke Daftar Project
        </Link>
      </main>
    );
  }

  const activeSlide =
    project.slides[activeSlideIndex] ?? project.slides[0];

  const statusLabel =
    saveStatus === "saving"
      ? "Menyimpan…"
      : saveStatus === "saved"
      ? "Tersimpan"
      : saveStatus === "quota_exceeded"
      ? "Memori penuh"
      : saveStatus === "error"
      ? "Gagal menyimpan"
      : "";

  return (
    <main className="flex min-h-dvh flex-col justify-between bg-neutral-950 text-neutral-100 pt-safe pb-safe">
      {/* StudioHeader */}
      <header className="mx-auto flex w-full max-w-lg items-center justify-between gap-2 border-b border-neutral-800 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/projects"
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-200"
            aria-label="Kembali ke Daftar Project"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold">{project.title}</p>
            <p
              className={`text-[11px] font-medium ${
                saveStatus === "error" || saveStatus === "quota_exceeded"
                  ? "text-red-400"
                  : "text-neutral-400"
              }`}
            >
              {statusLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={undo}
            disabled={past.length === 0}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-200 disabled:opacity-30"
            aria-label="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-200 disabled:opacity-30"
            aria-label="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveSheet("export")}
            className="flex min-h-11 items-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-extrabold text-neutral-950"
          >
            <Share className="h-4 w-4" />
            Export
          </button>
        </div>
      </header>

      {/* Banner peringatan kegagalan penyimpanan / kuota penuh */}
      {(saveStatus === "quota_exceeded" || saveStatus === "error") && (
        <div className="mx-auto mt-2 flex w-full max-w-lg items-center justify-between gap-2 px-3">
          <div className="flex flex-1 items-center justify-between gap-2 rounded-xl border border-red-800 bg-red-950/60 p-2.5 text-xs text-red-200">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
              {saveErrorMessage || "Gagal menyimpan ke browser."}
            </span>
            <button
              type="button"
              onClick={handleEmergencyBackup}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-red-500 px-2.5 py-1.5 text-[11px] font-bold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Backup
            </button>
          </div>
        </div>
      )}

      {/* Kanvas Tengah (4:5 Live Preview) */}
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-4 py-3">
        <div
          ref={previewContainerRef}
          onClick={() => setActiveSheet("text")}
          className="relative w-full cursor-pointer overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900 shadow-2xl"
          style={{ aspectRatio: "4 / 5" }}
        >
          <div
            style={{
              width: `${LOGICAL_WIDTH}px`,
              height: `${LOGICAL_HEIGHT}px`,
              transform: `scale(${previewScale})`,
              transformOrigin: "top left",
            }}
          >
            <SlideRenderer
              project={project}
              slide={activeSlide}
              mediaUrl={
                activeSlide.mediaRef
                  ? assetUrls[activeSlide.mediaRef.assetId]
                  : undefined
              }
            />
          </div>
        </div>

        {/* Navigasi Slide */}
        <div className="flex w-full items-center justify-between gap-2">
          <button
            type="button"
            disabled={activeSlideIndex === 0}
            onClick={() => setActiveSlideIndex(activeSlideIndex - 1)}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-200 disabled:opacity-30"
            aria-label="Slide sebelumnya"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="flex flex-1 items-center justify-center gap-1.5 overflow-x-auto py-1">
            {project.slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSlideIndex(idx)}
                className={`h-9 min-w-9 rounded-lg text-xs font-bold ${
                  idx === activeSlideIndex
                    ? "bg-amber-500 text-neutral-950"
                    : "border border-neutral-800 bg-neutral-900 text-neutral-400"
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={activeSlideIndex === project.slides.length - 1}
            onClick={() => setActiveSlideIndex(activeSlideIndex + 1)}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-200 disabled:opacity-30"
            aria-label="Slide berikutnya"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </section>

      {/* EditorBottomTabs */}
      <nav
        aria-label="Alat Editor"
        className="mx-auto grid w-full max-w-lg grid-cols-5 border-t border-neutral-800 bg-neutral-900/95 px-2 py-1.5"
      >
        {[
          { id: "text" as const, label: "Teks", icon: Type },
          { id: "layout" as const, label: "Layout", icon: LayoutGrid },
          { id: "theme" as const, label: "Tema", icon: Palette },
          { id: "slides" as const, label: "Slide", icon: Layers },
          { id: "preview" as const, label: "Preview", icon: Eye },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSheet(tab.id)}
              className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold text-neutral-300 active:bg-neutral-800"
            >
              <Icon className="h-4 w-4 text-amber-400" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sheets & Modals */}
      {activeSheet === "text" && (
        <TextEditSheet
          slide={activeSlide}
          onClose={() => setActiveSheet("none")}
        />
      )}
      {activeSheet === "layout" && (
        <LayoutSheet
          slide={activeSlide}
          onClose={() => setActiveSheet("none")}
        />
      )}
      {activeSheet === "theme" && (
        <ThemeSheet
          project={project}
          slide={activeSlide}
          onClose={() => setActiveSheet("none")}
        />
      )}
      {activeSheet === "slides" && (
        <SlideManagerSheet
          project={project}
          activeSlideIndex={activeSlideIndex}
          onClose={() => setActiveSheet("none")}
        />
      )}
      {activeSheet === "preview" && (
        <FullscreenCarouselPreview
          project={project}
          assetUrls={assetUrls}
          initialIndex={activeSlideIndex}
          onClose={() => setActiveSheet("none")}
        />
      )}
      {activeSheet === "export" && (
        <ExportCenterSheet
          project={project}
          activeSlide={activeSlide}
          getOffscreenNode={getOffscreenNode}
          onClose={() => setActiveSheet("none")}
        />
      )}

      {/* Offscreen Renderer untuk ExportEngine (1080x1350 tanpa scaling) */}
      {offscreenSlide && (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: "-9999px",
            top: 0,
            width: `${LOGICAL_WIDTH}px`,
            height: `${LOGICAL_HEIGHT}px`,
            pointerEvents: "none",
            zIndex: -1,
          }}
        >
          <div ref={offscreenRef}>
            <SlideRenderer
              project={project}
              slide={offscreenSlide}
              mediaUrl={
                offscreenSlide.mediaRef
                  ? assetUrls[offscreenSlide.mediaRef.assetId]
                  : undefined
              }
            />
          </div>
        </div>
      )}
    </main>
  );
}

export default function StudioEditorPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-neutral-950 text-sm text-neutral-400">
          Memuat Studio…
        </main>
      }
    >
      <StudioEditorInner />
    </Suspense>
  );
}
