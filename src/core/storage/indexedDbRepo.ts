"use client";

import { openDB, DBSchema, IDBPDatabase } from "idb";
import {
  AssetRecord,
  Project,
  WorkspaceMeta,
} from "@/types/domain";
import { CURRENT_SCHEMA_VERSION } from "@/core/schemas";

const DB_NAME = "feedstudio-db";
const DB_VERSION = 1;
const WORKSPACE_META_KEY = "default";

interface FeedStudioDB extends DBSchema {
  workspace: {
    key: string;
    value: WorkspaceMeta;
  };
  projects: {
    key: string;
    value: Project;
    indexes: { "by-updatedAt": string };
  };
  assets: {
    key: string;
    value: AssetRecord;
    indexes: { "by-projectId": string };
  };
}

export class StorageQuotaError extends Error {
  constructor(message = "Penyimpanan browser penuh.") {
    super(message);
    this.name = "StorageQuotaError";
  }
}

export class StorageUnavailableError extends Error {
  constructor(message = "IndexedDB tidak tersedia di mode browser ini.") {
    super(message);
    this.name = "StorageUnavailableError";
  }
}

let dbPromise: Promise<IDBPDatabase<FeedStudioDB>> | null = null;

function isQuotaError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    (err.name === "QuotaExceededError" ||
      err.name === "NS_ERROR_DOM_QUOTA_REACHED")
  );
}

function isTransientIdbError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    (err.name === "AbortError" ||
      err.name === "UnknownError" ||
      err.name === "InvalidStateError")
  );
}

async function getDb(): Promise<IDBPDatabase<FeedStudioDB>> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    throw new StorageUnavailableError();
  }

  if (!dbPromise) {
    dbPromise = openDB<FeedStudioDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("workspace")) {
          db.createObjectStore("workspace");
        }
        if (!db.objectStoreNames.contains("projects")) {
          const projectStore = db.createObjectStore("projects", {
            keyPath: "id",
          });
          projectStore.createIndex("by-updatedAt", "updatedAt");
        }
        if (!db.objectStoreNames.contains("assets")) {
          const assetStore = db.createObjectStore("assets", {
            keyPath: "id",
          });
          assetStore.createIndex("by-projectId", "projectId");
        }
      },
      blocked() {
        dbPromise = null;
      },
      terminated() {
        dbPromise = null;
      },
    });
  }

  return dbPromise;
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isQuotaError(err)) {
      throw new StorageQuotaError(
        "Kapasitas penyimpanan browser penuh. Segera backup project atau hapus project lama."
      );
    }
    if (isTransientIdbError(err)) {
      dbPromise = null;
      try {
        return await fn();
      } catch (retryErr) {
        if (isQuotaError(retryErr)) {
          throw new StorageQuotaError();
        }
        throw retryErr;
      }
    }
    throw err;
  }
}

export async function checkStorageHealth(): Promise<{
  available: boolean;
  persisted: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
}> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return {
      available: false,
      persisted: false,
      usageBytes: null,
      quotaBytes: null,
    };
  }

  try {
    await getDb();
    let persisted: boolean | null = null;
    if (navigator.storage?.persisted) {
      persisted = await navigator.storage.persisted().catch(() => null);
      if (persisted === false && navigator.storage?.persist) {
        persisted = await navigator.storage.persist().catch(() => false);
      }
    }

    let usageBytes: number | null = null;
    let quotaBytes: number | null = null;
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate().catch(() => null);
      usageBytes = est?.usage ?? null;
      quotaBytes = est?.quota ?? null;
    }

    return { available: true, persisted, usageBytes, quotaBytes };
  } catch {
    return {
      available: false,
      persisted: false,
      usageBytes: null,
      quotaBytes: null,
    };
  }
}

export async function getWorkspaceMeta(): Promise<WorkspaceMeta> {
  return withRetry(async () => {
    const db = await getDb();
    const existing = await db.get("workspace", WORKSPACE_META_KEY);
    return (
      existing ?? {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        defaultHandle: "@feedstudio.id",
      }
    );
  });
}

export async function saveWorkspaceMeta(meta: WorkspaceMeta): Promise<void> {
  return withRetry(async () => {
    const db = await getDb();
    await db.put("workspace", meta, WORKSPACE_META_KEY);
  });
}

export async function listProjects(): Promise<Project[]> {
  return withRetry(async () => {
    const db = await getDb();
    const all = await db.getAll("projects");
    return all.sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  });
}

export async function getProject(id: string): Promise<Project | undefined> {
  return withRetry(async () => {
    const db = await getDb();
    return db.get("projects", id);
  });
}

export async function saveProject(project: Project): Promise<void> {
  return withRetry(async () => {
    const db = await getDb();
    const updated: Project = {
      ...project,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    await db.put("projects", updated);
  });
}

export async function deleteProject(id: string): Promise<void> {
  return withRetry(async () => {
    const db = await getDb();
    const tx = db.transaction(["projects", "assets"], "readwrite");
    await tx.objectStore("projects").delete(id);

    const assetIndex = tx.objectStore("assets").index("by-projectId");
    let cursor = await assetIndex.openCursor(id);
    while (cursor) {
      await cursor.delete();
      cursor = await cursor.continue();
    }
    await tx.done;
  });
}

export async function duplicateProject(id: string): Promise<Project | null> {
  const original = await getProject(id);
  if (!original) return null;

  const newProjectId = crypto.randomUUID();
  const now = new Date().toISOString();
  const originalAssets = await getAssetsForProject(id);
  const assetIdMap = new Map<string, string>();

  for (const asset of originalAssets) {
    const newAssetId = crypto.randomUUID();
    assetIdMap.set(asset.id, newAssetId);
    await saveAssetRecord({
      ...asset,
      id: newAssetId,
      projectId: newProjectId,
    });
  }

  const copy: Project = {
    ...original,
    id: newProjectId,
    title: `${original.title} (Salinan)`,
    createdAt: now,
    updatedAt: now,
    slides: original.slides.map((s) => ({
      ...s,
      id: crypto.randomUUID(),
      mediaRef: s.mediaRef
        ? {
            ...s.mediaRef,
            assetId: assetIdMap.get(s.mediaRef.assetId) ?? s.mediaRef.assetId,
          }
        : undefined,
    })),
  };

  await saveProject(copy);
  return copy;
}

export async function saveAssetRecord(asset: AssetRecord): Promise<void> {
  return withRetry(async () => {
    const db = await getDb();
    await db.put("assets", asset);
  });
}

export async function getAssetRecord(
  id: string
): Promise<AssetRecord | undefined> {
  return withRetry(async () => {
    const db = await getDb();
    return db.get("assets", id);
  });
}

export async function getAssetsForProject(
  projectId: string
): Promise<AssetRecord[]> {
  return withRetry(async () => {
    const db = await getDb();
    return db.getAllFromIndex("assets", "by-projectId", projectId);
  });
}

export async function compressAndSaveImageAsset(
  projectId: string,
  file: File
): Promise<AssetRecord> {
  const MAX_WIDTH = 1440;
  const imgUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error("Gagal membaca gambar. Pastikan format JPEG/PNG/WebP."));
      el.src = imgUrl;
    });

    const scale = img.naturalWidth > MAX_WIDTH ? MAX_WIDTH / img.naturalWidth : 1;
    const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Konteks kanvas tidak tersedia untuk kompresi gambar.");
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error("Gagal mengompresi gambar."));
        },
        "image/jpeg",
        0.84
      );
    });

    const record: AssetRecord = {
      id: crypto.randomUUID(),
      projectId,
      mimeType: blob.type || "image/jpeg",
      sizeBytes: blob.size,
      width: targetWidth,
      height: targetHeight,
      blob,
    };

    await saveAssetRecord(record);
    return record;
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}
