"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  Download,
  Edit3,
  FolderOpen,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
} from "lucide-react";
import { Project } from "@/types/domain";
import {
  checkStorageHealth,
  deleteProject,
  duplicateProject,
  listProjects,
  saveProject,
} from "@/core/storage/indexedDbRepo";
import {
  createBackupBundle,
  downloadBackupFile,
  restoreBackupFromText,
} from "@/core/storage/backupService";
import { getPresetById } from "@/core/design-engine/presets";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const health = await checkStorageHealth();
      if (!health.available) {
        setStorageWarning(
          "Penyimpanan lokal browser (IndexedDB) tidak tersedia atau diblokir (mis. mode Private Browsing). Perubahan berisiko hilang saat tab ditutup tanpa Backup."
        );
      } else if (health.persisted === false) {
        setStorageWarning(
          "Simpan file backup (.feedstudio.json) secara berkala agar project aman dari pembersihan cache browser."
        );
      }

      const items = await listProjects();
      setProjects(items);
    } catch {
      setErrorMsg("Gagal memuat daftar project dari IndexedDB.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleDuplicate = async (id: string) => {
    try {
      await duplicateProject(id);
      setToast("Project berhasil diduplikasi.");
      await loadAll();
    } catch {
      setErrorMsg("Gagal menduplikasi project.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteProject(id);
      setConfirmDeleteId(null);
      setToast("Project dihapus.");
      await loadAll();
    } catch {
      setErrorMsg("Gagal menghapus project.");
    }
  };

  const handleRenameSubmit = async (proj: Project) => {
    const trimmed = renameText.trim();
    if (!trimmed) return;
    try {
      await saveProject({ ...proj, title: trimmed });
      setRenamingId(null);
      setToast("Nama project diperbarui.");
      await loadAll();
    } catch {
      setErrorMsg("Gagal mengganti nama project.");
    }
  };

  const handleBackupSingle = async (proj: Project) => {
    setErrorMsg(null);
    try {
      const { jsonString, sizeKb } = await createBackupBundle({
        projectId: proj.id,
        includeAssets: true,
      });
      const slug = proj.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30);
      downloadBackupFile(jsonString, `${slug || "project"}.feedstudio.json`);
      setToast(`Backup selesai (${sizeKb} KB).`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal membuat file backup."
      );
    }
  };

  const handleBackupAll = async () => {
    setErrorMsg(null);
    if (projects.length === 0) {
      setErrorMsg("Belum ada project untuk dibackup.");
      return;
    }
    try {
      const { jsonString, sizeKb } = await createBackupBundle({
        includeAssets: true,
      });
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadBackupFile(
        jsonString,
        `feedstudio-workspace-${dateStr}.feedstudio.json`
      );
      setToast(`Backup seluruh workspace selesai (${sizeKb} KB).`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal membuat backup workspace."
      );
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg(null);
    try {
      const text = await file.text();
      const res = await restoreBackupFromText(text);
      setToast(
        `Berhasil memulihkan ${res.importedCount} project sebagai project baru.`
      );
      await loadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memulihkan file backup."
      );
    }
  };

  const filtered = projects.filter((p) =>
    p.title.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100 px-4 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 py-4">
        {/* Header */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-200"
              aria-label="Kembali ke Beranda"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-lg font-extrabold">Daftar Project</h1>
              <p className="text-xs text-neutral-400">
                Tersimpan lokal di perangkat Anda
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-300"
              aria-label="Pengaturan"
            >
              <Settings className="h-5 w-5" />
            </Link>
            <Link
              href="/projects/new"
              className="flex min-h-11 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 text-sm font-bold text-neutral-950"
            >
              <Plus className="h-4 w-4" />
              Baru
            </Link>
          </div>
        </header>

        {/* Peringatan Storage / Backup */}
        {storageWarning && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-800/60 bg-amber-950/30 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{storageWarning}</span>
          </div>
        )}

        {/* Toolbar Pencarian + Backup/Restore */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul project…"
              className="min-h-11 w-full rounded-xl border border-neutral-800 bg-neutral-900 pl-9 pr-3 text-neutral-100 placeholder:text-neutral-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleBackupAll}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900 px-3 text-xs font-bold text-neutral-200 active:scale-95 sm:flex-none"
            >
              <Download className="h-4 w-4" />
              Backup Semua
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900 px-3 text-xs font-bold text-neutral-200 active:scale-95 sm:flex-none"
            >
              <Upload className="h-4 w-4" />
              Restore
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.feedstudio.json,application/json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </div>
        </div>

        {/* Notifikasi */}
        {toast && (
          <div className="rounded-xl border border-emerald-800 bg-emerald-950/60 px-3.5 py-2.5 text-xs text-emerald-200">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-red-800 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {/* Daftar Project */}
        {loading ? (
          <div className="py-12 text-center text-sm text-neutral-400">
            Memuat project…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-neutral-800 bg-neutral-900/40 px-5 py-12 text-center">
            <FolderOpen className="h-8 w-8 text-neutral-500" />
            <p className="text-sm font-semibold text-neutral-200">
              {projects.length === 0
                ? "Belum ada project carousel"
                : "Tidak ada project yang cocok"}
            </p>
            <p className="max-w-xs text-xs text-neutral-400">
              Buat carousel baru dari teks atau dokumen PDF/DOCX, atau pulihkan
              dari file backup .feedstudio.json.
            </p>
            <Link
              href="/projects/new"
              className="mt-1 flex min-h-11 items-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-bold text-neutral-950"
            >
              <Plus className="h-4 w-4" />
              Buat Carousel Baru
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filtered.map((proj) => {
              const preset = getPresetById(proj.presetId);
              const isRenaming = renamingId === proj.id;
              const isConfirmDelete = confirmDeleteId === proj.id;

              return (
                <article
                  key={proj.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {isRenaming ? (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            className="min-h-10 w-full rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 text-neutral-100"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameSubmit(proj)}
                            className="min-h-10 rounded-lg bg-amber-500 px-3 text-xs font-bold text-neutral-950"
                          >
                            Simpan
                          </button>
                        </div>
                      ) : (
                        <Link
                          href={`/studio/${proj.id}`}
                          className="block truncate text-base font-bold text-neutral-100 hover:text-amber-400"
                        >
                          {proj.title}
                        </Link>
                      )}
                      <p className="mt-1 text-xs text-neutral-400">
                        {proj.slides.length} slide • {preset.name}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        Diperbarui{" "}
                        {new Date(proj.updatedAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>

                    {/* Swatch warna preset */}
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-700"
                      style={{ backgroundColor: preset.background }}
                    >
                      <span
                        className="h-4 w-4 rounded-full"
                        style={{ backgroundColor: preset.accent }}
                      />
                    </div>
                  </div>

                  {isConfirmDelete ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-red-900/60 bg-red-950/40 p-2">
                      <span className="text-xs text-red-200">
                        Hapus permanen?
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-9 rounded-lg bg-neutral-800 px-2.5 text-xs font-semibold text-neutral-200"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(proj.id)}
                          className="min-h-9 rounded-lg bg-red-600 px-2.5 text-xs font-bold text-white"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-1.5 border-t border-neutral-800 pt-2.5">
                      <Link
                        href={`/studio/${proj.id}`}
                        className="flex min-h-10 flex-1 items-center justify-center rounded-xl bg-neutral-800 px-3 text-xs font-bold text-neutral-100 hover:bg-neutral-700"
                      >
                        Buka Studio
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(proj.id);
                          setRenameText(proj.title);
                        }}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-neutral-800 text-neutral-300"
                        aria-label="Ganti nama"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(proj.id)}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-neutral-800 text-neutral-300"
                        aria-label="Duplikasi project"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBackupSingle(proj)}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-neutral-800 text-neutral-300"
                        aria-label="Backup project"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-neutral-800 text-red-400"
                        aria-label="Hapus project"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
