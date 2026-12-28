"use client";

import { create } from "zustand";
import {
  Project,
  ProjectBrandMeta,
  ProjectThemeOverrides,
  SaveStatus,
  Slide,
  SlideContent,
  SlideRole,
  SlideStyleOverride,
} from "@/types/domain";
import {
  getAssetsForProject,
  saveProject,
  StorageQuotaError,
} from "@/core/storage/indexedDbRepo";
import { getVariantsForRole } from "@/core/design-engine/layoutEngine";

export const MAX_HISTORY_STEPS = 30;
const TEXT_COALESCE_MS = 450;
const AUTOSAVE_DEBOUNCE_MS = 650;

interface EditorState {
  project: Project | null;
  past: Project[];
  future: Project[];
  activeSlideIndex: number;
  saveStatus: SaveStatus;
  saveErrorMessage: string | null;
  assetUrls: Record<string, string>;
  lastTextEditAt: number;

  loadProjectIntoStore: (project: Project) => Promise<void>;
  clearStore: () => void;
  setActiveSlideIndex: (index: number) => void;

  // 6 kategori aksi Undo/Redo wajib MVP
  updateSlideContent: (
    slideId: string,
    patch: Partial<SlideContent>
  ) => void;
  updateProjectTitle: (title: string) => void;
  updateProjectPreset: (presetId: string) => void;
  updateProjectThemeOverrides: (patch: Partial<ProjectThemeOverrides>) => void;
  updateProjectBrandMeta: (patch: Partial<ProjectBrandMeta>) => void;
  updateSlideStyleOverride: (
    slideId: string,
    patch: Partial<SlideStyleOverride>
  ) => void;
  updateSlideLayout: (
    slideId: string,
    role: SlideRole,
    layoutVariant: string
  ) => void;
  updateSlideMedia: (
    slideId: string,
    mediaRef: Slide["mediaRef"] | undefined,
    previewObjectUrl?: string
  ) => void;
  addSlide: (afterIndex?: number) => void;
  deleteSlide: (slideId: string) => void;
  duplicateSlide: (slideId: string) => void;
  reorderSlide: (fromIndex: number, toIndex: number) => void;

  undo: () => void;
  redo: () => void;
  flushSave: () => Promise<void>;
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

function pushPast(past: Project[], current: Project): Project[] {
  const next = [...past, current];
  if (next.length > MAX_HISTORY_STEPS) {
    return next.slice(next.length - MAX_HISTORY_STEPS);
  }
  return next;
}

function scheduleAutosave(
  get: () => EditorState,
  set: (partial: Partial<EditorState>) => void
) {
  if (autosaveTimer) {
    clearTimeout(autosaveTimer);
  }
  set({ saveStatus: "saving", saveErrorMessage: null });

  autosaveTimer = setTimeout(async () => {
    const { project } = get();
    if (!project) return;
    try {
      await saveProject(project);
      set({ saveStatus: "saved", saveErrorMessage: null });
    } catch (err) {
      if (err instanceof StorageQuotaError) {
        set({
          saveStatus: "quota_exceeded",
          saveErrorMessage: err.message,
        });
      } else {
        set({
          saveStatus: "error",
          saveErrorMessage:
            "Gagal menyimpan otomatis ke browser. Segera unduh Backup Project.",
        });
      }
    }
  }, AUTOSAVE_DEBOUNCE_MS);
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null,
  past: [],
  future: [],
  activeSlideIndex: 0,
  saveStatus: "idle",
  saveErrorMessage: null,
  assetUrls: {},
  lastTextEditAt: 0,

  loadProjectIntoStore: async (project) => {
    const prevUrls = get().assetUrls;
    Object.values(prevUrls).forEach((u) => URL.revokeObjectURL(u));

    const assets = await getAssetsForProject(project.id).catch(() => []);
    const assetUrls: Record<string, string> = {};
    for (const asset of assets) {
      assetUrls[asset.id] = URL.createObjectURL(asset.blob);
    }

    set({
      project,
      past: [],
      future: [],
      activeSlideIndex: 0,
      saveStatus: "saved",
      saveErrorMessage: null,
      assetUrls,
      lastTextEditAt: 0,
    });
  },

  clearStore: () => {
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    const prevUrls = get().assetUrls;
    Object.values(prevUrls).forEach((u) => URL.revokeObjectURL(u));
    set({
      project: null,
      past: [],
      future: [],
      activeSlideIndex: 0,
      saveStatus: "idle",
      saveErrorMessage: null,
      assetUrls: {},
    });
  },

  setActiveSlideIndex: (index) => {
    const total = get().project?.slides.length ?? 0;
    if (total === 0) return;
    const clamped = Math.max(0, Math.min(total - 1, index));
    set({ activeSlideIndex: clamped });
  },

  updateSlideContent: (slideId, patch) => {
    const { project, past, lastTextEditAt } = get();
    if (!project) return;

    const now = Date.now();
    const shouldCoalesce = now - lastTextEditAt < TEXT_COALESCE_MS && past.length > 0;
    const nextPast = shouldCoalesce ? past : pushPast(past, project);

    const nextProject: Project = {
      ...project,
      slides: project.slides.map((s) =>
        s.id === slideId
          ? { ...s, content: { ...s.content, ...patch } }
          : s
      ),
    };

    set({
      project: nextProject,
      past: nextPast,
      future: [],
      lastTextEditAt: now,
    });
    scheduleAutosave(get, set);
  },

  updateProjectTitle: (title) => {
    const { project, past, lastTextEditAt } = get();
    if (!project) return;

    const now = Date.now();
    const shouldCoalesce = now - lastTextEditAt < TEXT_COALESCE_MS && past.length > 0;
    const nextPast = shouldCoalesce ? past : pushPast(past, project);

    set({
      project: { ...project, title },
      past: nextPast,
      future: [],
      lastTextEditAt: now,
    });
    scheduleAutosave(get, set);
  },

  updateProjectPreset: (presetId) => {
    const { project, past } = get();
    if (!project) return;

    set({
      project: { ...project, presetId, themeOverrides: {} },
      past: pushPast(past, project),
      future: [],
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  updateProjectThemeOverrides: (patch) => {
    const { project, past } = get();
    if (!project) return;

    set({
      project: {
        ...project,
        themeOverrides: { ...project.themeOverrides, ...patch },
      },
      past: pushPast(past, project),
      future: [],
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  updateProjectBrandMeta: (patch) => {
    const { project, past } = get();
    if (!project) return;

    set({
      project: {
        ...project,
        brandMeta: { ...project.brandMeta, ...patch },
      },
      past: pushPast(past, project),
      future: [],
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  updateSlideStyleOverride: (slideId, patch) => {
    const { project, past } = get();
    if (!project) return;

    set({
      project: {
        ...project,
        slides: project.slides.map((s) =>
          s.id === slideId
            ? { ...s, styleOverride: { ...s.styleOverride, ...patch } }
            : s
        ),
      },
      past: pushPast(past, project),
      future: [],
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  updateSlideLayout: (slideId, role, layoutVariant) => {
    const { project, past } = get();
    if (!project) return;

    set({
      project: {
        ...project,
        slides: project.slides.map((s) =>
          s.id === slideId ? { ...s, role, layoutVariant } : s
        ),
      },
      past: pushPast(past, project),
      future: [],
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  updateSlideMedia: (slideId, mediaRef, previewObjectUrl) => {
    const { project, past, assetUrls } = get();
    if (!project) return;

    const nextAssetUrls = { ...assetUrls };
    if (mediaRef && previewObjectUrl) {
      nextAssetUrls[mediaRef.assetId] = previewObjectUrl;
    }

    set({
      project: {
        ...project,
        slides: project.slides.map((s) =>
          s.id === slideId ? { ...s, mediaRef } : s
        ),
      },
      past: pushPast(past, project),
      future: [],
      assetUrls: nextAssetUrls,
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  addSlide: (afterIndex) => {
    const { project, past, activeSlideIndex } = get();
    if (!project) return;

    const insertAt =
      afterIndex !== undefined ? afterIndex + 1 : activeSlideIndex + 1;
    const newSlide: Slide = {
      id: crypto.randomUUID(),
      order: insertAt,
      role: "key_point",
      layoutVariant: getVariantsForRole("key_point")[0],
      compositionSeed: Date.now() % 1000,
      content: {
        eyebrow: "POIN BARU",
        heading: "Judul Poin Utama Anda",
        body: "Tuliskan penjelasan singkat dan padat agar mudah dibaca di layar smartphone.",
      },
    };

    const slides = [...project.slides];
    slides.splice(insertAt, 0, newSlide);
    const reindexed = slides.map((s, idx) => ({ ...s, order: idx }));

    set({
      project: { ...project, slides: reindexed },
      past: pushPast(past, project),
      future: [],
      activeSlideIndex: insertAt,
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  deleteSlide: (slideId) => {
    const { project, past, activeSlideIndex } = get();
    if (!project || project.slides.length <= 1) return;

    const filtered = project.slides
      .filter((s) => s.id !== slideId)
      .map((s, idx) => ({ ...s, order: idx }));

    const nextIndex = Math.min(activeSlideIndex, filtered.length - 1);

    set({
      project: { ...project, slides: filtered },
      past: pushPast(past, project),
      future: [],
      activeSlideIndex: nextIndex,
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  duplicateSlide: (slideId) => {
    const { project, past } = get();
    if (!project) return;

    const idx = project.slides.findIndex((s) => s.id === slideId);
    if (idx === -1) return;

    const target = project.slides[idx];
    const copy: Slide = {
      ...target,
      id: crypto.randomUUID(),
      content: {
        ...target.content,
        bullets: target.content.bullets ? [...target.content.bullets] : undefined,
      },
      styleOverride: target.styleOverride ? { ...target.styleOverride } : undefined,
      mediaRef: target.mediaRef ? { ...target.mediaRef } : undefined,
    };

    const slides = [...project.slides];
    slides.splice(idx + 1, 0, copy);
    const reindexed = slides.map((s, i) => ({ ...s, order: i }));

    set({
      project: { ...project, slides: reindexed },
      past: pushPast(past, project),
      future: [],
      activeSlideIndex: idx + 1,
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  reorderSlide: (fromIndex, toIndex) => {
    const { project, past } = get();
    if (!project) return;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= project.slides.length ||
      toIndex >= project.slides.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    const slides = [...project.slides];
    const [moved] = slides.splice(fromIndex, 1);
    slides.splice(toIndex, 0, moved);
    const reindexed = slides.map((s, idx) => ({ ...s, order: idx }));

    set({
      project: { ...project, slides: reindexed },
      past: pushPast(past, project),
      future: [],
      activeSlideIndex: toIndex,
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  undo: () => {
    const { project, past, future, activeSlideIndex } = get();
    if (!project || past.length === 0) return;

    const previous = past[past.length - 1];
    const newPast = past.slice(0, past.length - 1);
    const nextFuture = [project, ...future].slice(0, MAX_HISTORY_STEPS);

    set({
      project: previous,
      past: newPast,
      future: nextFuture,
      activeSlideIndex: Math.min(activeSlideIndex, previous.slides.length - 1),
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  redo: () => {
    const { project, past, future, activeSlideIndex } = get();
    if (!project || future.length === 0) return;

    const next = future[0];
    const newFuture = future.slice(1);

    set({
      project: next,
      past: pushPast(past, project),
      future: newFuture,
      activeSlideIndex: Math.min(activeSlideIndex, next.slides.length - 1),
      lastTextEditAt: 0,
    });
    scheduleAutosave(get, set);
  },

  flushSave: async () => {
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    const { project } = get();
    if (!project) return;
    set({ saveStatus: "saving" });
    try {
      await saveProject(project);
      set({ saveStatus: "saved", saveErrorMessage: null });
    } catch (err) {
      if (err instanceof StorageQuotaError) {
        set({ saveStatus: "quota_exceeded", saveErrorMessage: err.message });
      } else {
        set({
          saveStatus: "error",
          saveErrorMessage: "Gagal menyimpan perubahan.",
        });
      }
    }
  },
}));
