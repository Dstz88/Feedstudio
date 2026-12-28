"use client";

import {
  AssetRecord,
  BackupAssetEntry,
  BackupBundle,
  Project,
} from "@/types/domain";
import {
  backupBundleSchema,
  CURRENT_SCHEMA_VERSION,
} from "@/core/schemas";
import {
  getAssetsForProject,
  getProject,
  listProjects,
  saveAssetRecord,
  saveProject,
} from "@/core/storage/indexedDbRepo";

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Gagal membaca blob aset."));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function createBackupBundle(options: {
  projectId?: string;
  includeAssets?: boolean;
}): Promise<{ bundle: BackupBundle; jsonString: string; sizeKb: number }> {
  const includeAssets = options.includeAssets ?? true;
  let projects: Project[] = [];

  if (options.projectId) {
    const single = await getProject(options.projectId);
    if (!single) {
      throw new Error("Project tidak ditemukan untuk dibackup.");
    }
    projects = [single];
  } else {
    projects = await listProjects();
  }

  const assets: BackupAssetEntry[] = [];
  if (includeAssets) {
    for (const project of projects) {
      const projectAssets = await getAssetsForProject(project.id);
      for (const asset of projectAssets) {
        const dataUrl = await blobToDataUrl(asset.blob);
        assets.push({
          id: asset.id,
          projectId: asset.projectId,
          mimeType: asset.mimeType,
          width: asset.width,
          height: asset.height,
          dataUrl,
        });
      }
    }
  }

  const bundle: BackupBundle = {
    format: "feedstudio-backup",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    projects,
    assets: assets.length > 0 ? assets : undefined,
  };

  const jsonString = JSON.stringify(bundle, null, 2);
  const sizeKb = Math.max(1, Math.round(new Blob([jsonString]).size / 1024));
  return { bundle, jsonString, sizeKb };
}

export function downloadBackupFile(jsonString: string, filename: string): void {
  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function restoreBackupFromText(
  rawJson: string
): Promise<{ importedCount: number; projectTitles: string[] }> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    throw new Error(
      "File backup bukan JSON yang valid. Pastikan Anda memilih file .feedstudio.json."
    );
  }

  const result = backupBundleSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new Error(
      "Format file backup tidak sesuai dengan struktur FeedStudio atau file korup."
    );
  }

  const bundle = result.data;
  if (bundle.schemaVersion > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Versi schema backup (v${bundle.schemaVersion}) lebih baru dari versi aplikasi saat ini.`
    );
  }

  // Impor sebagai project baru (ID baru) agar tidak menimpa project aktif
  const projectIdMap = new Map<string, string>();
  const assetIdMap = new Map<string, string>();
  const now = new Date().toISOString();

  if (bundle.assets) {
    for (const asset of bundle.assets) {
      const newProjectId =
        projectIdMap.get(asset.projectId) ?? crypto.randomUUID();
      projectIdMap.set(asset.projectId, newProjectId);

      const newAssetId = crypto.randomUUID();
      assetIdMap.set(asset.id, newAssetId);

      const blob = dataUrlToBlob(asset.dataUrl);
      const record: AssetRecord = {
        id: newAssetId,
        projectId: newProjectId,
        mimeType: asset.mimeType,
        sizeBytes: blob.size,
        width: asset.width,
        height: asset.height,
        blob,
      };
      await saveAssetRecord(record);
    }
  }

  const importedTitles: string[] = [];
  for (const proj of bundle.projects) {
    const newProjId = projectIdMap.get(proj.id) ?? crypto.randomUUID();
    const restoredProject: Project = {
      ...proj,
      id: newProjId,
      title: `${proj.title} (Dipulihkan)`,
      updatedAt: now,
      slides: proj.slides.map((s) => ({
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
    await saveProject(restoredProject);
    importedTitles.push(restoredProject.title);
  }

  return {
    importedCount: importedTitles.length,
    projectTitles: importedTitles,
  };
}
