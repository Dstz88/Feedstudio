"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Download, HardDrive, Upload } from "lucide-react";
import {
  checkStorageHealth,
  getWorkspaceMeta,
  saveWorkspaceMeta,
} from "@/core/storage/indexedDbRepo";
import {
  createBackupBundle,
  downloadBackupFile,
  restoreBackupFromText,
} from "@/core/storage/backupService";
import { CURRENT_SCHEMA_VERSION } from "@/core/schemas";

export default function SettingsPage() {
  const [defaultHandle, setDefaultHandle] = useState("@feedstudio.id");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<{
    available: boolean;
    persisted: boolean | null;
    usageMb: string;
    quotaMb: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    getWorkspaceMeta()
      .then((meta) => {
        if (meta.defaultHandle) setDefaultHandle(meta.defaultHandle);
      })
      .catch(() => {});

    checkStorageHealth()
      .then((h) => {
        setStorageInfo({
          available: h.available,
          persisted: h.persisted,
          usageMb:
            h.usageBytes !== null
              ? `${(h.usageBytes / (1024 * 1024)).toFixed(2)} MB`
              : "Tidak diketahui",
          quotaMb:
            h.quotaBytes !== null
              ? `${(h.quotaBytes / (1024 * 1024)).toFixed(0)} MB`
              : "Tidak diketahui",
        });
      })
      .catch(() => {});
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const existing = await getWorkspaceMeta();
      await saveWorkspaceMeta({
        ...existing,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        defaultHandle: defaultHandle.trim() || "@feedstudio.id",
      });
      setSavedNotice("Pengaturan default berhasil disimpan.");
    } catch {
      setErrorMsg("Gagal menyimpan pengaturan.");
    }
  };

  const handleBackupAll = async () => {
    setErrorMsg(null);
    try {
      const { bundle, jsonString, sizeKb } = await createBackupBundle({
        includeAssets: true,
      });
      if (bundle.projects.length === 0) {
        setErrorMsg("Belum ada project untuk dibackup.");
        return;
      }
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadBackupFile(
        jsonString,
        `feedstudio-backup-${dateStr}.feedstudio.json`
      );
      setSavedNotice(
        `Backup ${bundle.projects.length} project selesai (${sizeKb} KB).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal membuat file backup."
      );
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorMsg(null);
    try {
      const raw = await file.text();
      const res = await restoreBackupFromText(raw);
      setSavedNotice(
        `Berhasil memulihkan ${res.importedCount} project (${res.projectTitles.join(", ")}).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memulihkan backup."
      );
    }
  };

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100 px-4 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5 py-4">
        <header className="flex items-center gap-2.5">
          <Link
            href="/projects"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-200"
            aria-label="Kembali"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-lg font-extrabold">Pengaturan Lokal</h1>
            <p className="text-xs text-neutral-400">
              Identitas default & perlindungan data
            </p>
          </div>
        </header>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-800 bg-emerald-950/60 p-3 text-xs text-emerald-200">
            <Check className="h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-red-800 bg-red-950/60 p-3 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={handleSaveSettings}
          className="flex flex-col gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4"
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-neutral-300">
              Default Handle Instagram
            </span>
            <input
              type="text"
              value={defaultHandle}
              onChange={(e) => setDefaultHandle(e.target.value)}
              placeholder="@username"
              className="min-h-11 rounded-xl border border-neutral-700 bg-neutral-950 px-3 text-neutral-100 focus:border-amber-500 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-amber-500 px-4 text-sm font-bold text-neutral-950"
          >
            Simpan Pengaturan
          </button>
        </form>

        <section className="flex flex-col gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold">Penyimpanan IndexedDB</h2>
          </div>
          {storageInfo ? (
            <dl className="grid grid-cols-2 gap-y-2 text-xs">
              <dt className="text-neutral-400">Status</dt>
              <dd className="text-right font-semibold">
                {storageInfo.available ? "Aktif (Lokal)" : "Tidak Tersedia"}
              </dd>
              <dt className="text-neutral-400">Persistensi Browser</dt>
              <dd className="text-right font-semibold">
                {storageInfo.persisted ? "Persisten" : "Standar"}
              </dd>
              <dt className="text-neutral-400">Terpakai</dt>
              <dd className="text-right font-mono">{storageInfo.usageMb}</dd>
              <dt className="text-neutral-400">Kuota Browser</dt>
              <dd className="text-right font-mono">{storageInfo.quotaMb}</dd>
            </dl>
          ) : (
            <p className="text-xs text-neutral-400">Memeriksa kuota…</p>
          )}
        </section>

        <section className="flex flex-col gap-2.5 rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
          <h2 className="text-sm font-bold">Backup & Restore Workspace</h2>
          <p className="text-xs text-neutral-400">
            Karena aplikasi berjalan tanpa login/cloud sync, simpan file
            .feedstudio.json secara berkala sebagai cadangan utama.
          </p>
          <button
            type="button"
            onClick={handleBackupAll}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-neutral-800 px-4 text-xs font-bold text-neutral-100"
          >
            <Download className="h-4 w-4" />
            Unduh Backup Semua Project
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-neutral-700 bg-neutral-950 px-4 text-xs font-bold text-neutral-200"
          >
            <Upload className="h-4 w-4" />
            Restore dari File .feedstudio.json
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.feedstudio.json,application/json"
            onChange={handleRestore}
            className="hidden"
          />
        </section>
      </div>
    </main>
  );
}
