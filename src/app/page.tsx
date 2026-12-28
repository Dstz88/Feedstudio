"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Layers,
  Palette,
  Plus,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Project } from "@/types/domain";
import { listProjects } from "@/core/storage/indexedDbRepo";

const BENEFITS = [
  {
    icon: Wand2,
    title: "Materi Panjang Jadi Padat & Rapi",
    desc: "Ubah artikel, catatan kuliah, atau dokumen PDF/DOCX menjadi alur slide Hook → Poin → Kutipan → CTA dalam hitungan detik.",
  },
  {
    icon: Palette,
    title: "Design Engine Anti-Monoton",
    desc: "Komposisi layout bervariasi otomatis per peran slide, lengkap dengan safe margin, hierarki tipografi, dan 6 preset warna kurasi.",
  },
  {
    icon: Smartphone,
    title: "Nyaman di Layar Smartphone",
    desc: "Dirancang mobile-first untuk iPhone & Android: edit teks, geser slide, dan preview rasio 4:5 tanpa ribet drag-and-drop.",
  },
  {
    icon: ShieldCheck,
    title: "Local-First Tanpa Login",
    desc: "Semua project tersimpan aman di browser Anda (IndexedDB) dengan autosave otomatis serta fitur Backup & Restore .feedstudio.json.",
  },
];

const TUTORIAL_STEPS = [
  {
    step: "01",
    icon: FileText,
    title: "Masukkan Materi atau Unggah Dokumen",
    desc: "Tempel teks langsung (maks 20.000 karakter) atau unggah file .txt, .md, .docx, maupun .pdf teks.",
  },
  {
    step: "02",
    icon: Sparkles,
    title: "Susun Outline dengan AI",
    desc: "Pilih jumlah slide (4–10), gaya bahasa, serta provider AI (Google Gemini atau 9Router Kirik), lalu tinjau outline-nya.",
  },
  {
    step: "03",
    icon: Palette,
    title: "Sesuaikan di Studio Editor",
    desc: "Edit teks, ganti variasi layout, ubah warna tema, tambah gambar latar, atur urutan slide, dan gunakan Undo/Redo.",
  },
  {
    step: "04",
    icon: Download,
    title: "Preview 4:5 & Export PNG / ZIP",
    desc: "Cek tampilan penuh 4:5, lalu simpan PNG tajam berukuran tepat 1080 × 1350 px per slide atau unduh semua sekaligus dalam ZIP.",
  },
];

export default function HomePage() {
  const [recentProject, setRecentProject] = useState<Project | null>(null);
  const [projectCount, setProjectCount] = useState<number>(0);

  useEffect(() => {
    listProjects()
      .then((all) => {
        setProjectCount(all.length);
        if (all.length > 0) {
          setRecentProject(all[0]);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100 px-5 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-10 py-6">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-neutral-950">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight">
                FeedStudio
              </span>
              <p className="text-[11px] text-neutral-400">
                Carousel 1080 × 1350 px
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/projects"
              className="flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900 px-3 text-xs font-bold text-neutral-200 active:scale-95"
            >
              <FolderOpen className="h-4 w-4" />
              Project {projectCount > 0 ? `(${projectCount})` : ""}
            </Link>
            <Link
              href="/settings"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-300 active:scale-95"
              aria-label="Pengaturan"
            >
              <Settings className="h-5 w-5" />
            </Link>
          </div>
        </header>

        {/* Hero Section */}
        <section className="flex flex-col gap-5">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            AI Content Planner + Design Engine
          </div>

          <h1 className="font-serif text-4xl font-bold leading-[1.12] tracking-tight text-neutral-50 sm:text-5xl">
            Ubah materi mentah jadi Instagram Carousel siap publikasi.
          </h1>

          <p className="text-sm leading-relaxed text-neutral-400 sm:text-base">
            Tempel catatan atau unggah dokumen PDF, DOCX, TXT, maupun MD.
            FeedStudio menyusun alur naratif, menjaga hierarki tipografi, dan
            menghasilkan PNG tajam{" "}
            <strong className="text-neutral-200">1080 × 1350 px</strong>{" "}
            langsung dari browser.
          </p>

          {/* CTA Utama */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/projects/new"
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-neutral-950 shadow-lg active:scale-[0.99]"
            >
              <Plus className="h-5 w-5" />
              Buat Carousel Baru
            </Link>

            <Link
              href="/projects"
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-neutral-800 bg-neutral-900 px-5 text-sm font-bold text-neutral-200 active:scale-[0.99]"
            >
              <FolderOpen className="h-4 w-4" />
              Daftar Project {projectCount > 0 ? `(${projectCount})` : ""}
            </Link>
          </div>

          {/* Pintasan Project Terakhir */}
          {recentProject && (
            <Link
              href={`/studio/${recentProject.id}`}
              className="flex items-center justify-between rounded-2xl border border-neutral-800 bg-neutral-900/90 p-4 transition active:scale-[0.99]"
            >
              <div className="min-w-0 pr-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                  Lanjutkan Terakhir
                </p>
                <p className="truncate text-sm font-bold text-neutral-100">
                  {recentProject.title}
                </p>
                <p className="text-xs text-neutral-400">
                  {recentProject.slides.length} slide
                </p>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-neutral-400" />
            </Link>
          )}
        </section>

        {/* Manfaat & Kegunaan */}
        <section className="flex flex-col gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Manfaat & Kegunaan
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-neutral-50">
              Kenapa Pakai FeedStudio?
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex flex-col gap-2 rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-neutral-100">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-neutral-400">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Tutorial & Flow Cara Pemakaian */}
        <section className="flex flex-col gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Tutorial Singkat
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-neutral-50">
              Alur Pemakaian (4 Langkah)
            </h2>
          </div>

          <div className="flex flex-col gap-3">
            {TUTORIAL_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="flex items-start gap-3.5 rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 font-mono text-xs font-extrabold text-neutral-950">
                    {item.step}
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                      <Icon className="h-4 w-4 text-amber-400" />
                      <h3 className="text-sm font-bold text-neutral-100">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-xs leading-relaxed text-neutral-400">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Footer CTA */}
        <footer className="flex flex-col items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 text-center">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Gratis & Tanpa Login — Data Tersimpan di Browser Anda
          </div>
          <Link
            href="/projects/new"
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-neutral-950 shadow-lg active:scale-[0.99]"
          >
            <Plus className="h-5 w-5" />
            Mulai Buat Carousel Sekarang
          </Link>
        </footer>
      </div>
    </main>
  );
}
