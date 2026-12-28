"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FolderOpen,
  Layers,
  Plus,
  Settings,
  Sparkles,
} from "lucide-react";
import { Project } from "@/types/domain";
import { listProjects } from "@/core/storage/indexedDbRepo";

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
    <main className="flex min-h-dvh flex-col justify-between bg-neutral-950 text-neutral-100 px-5 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between py-6">
        {/* Header ringkas */}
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

          <Link
            href="/settings"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-300 active:scale-95"
            aria-label="Pengaturan"
          >
            <Settings className="h-5 w-5" />
          </Link>
        </header>

        {/* Hero utama */}
        <section className="my-auto flex flex-col gap-5 py-8">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            AI Content Planner + Design Engine
          </div>

          <h1 className="font-serif text-4xl font-bold leading-[1.12] tracking-tight text-neutral-50">
            Ubah materi mentah jadi Instagram Carousel siap publikasi.
          </h1>

          <p className="text-sm leading-relaxed text-neutral-400">
            Tempel catatan atau unggah dokumen PDF, DOCX, TXT, maupun MD.
            FeedStudio menyusun alur naratif, menjaga hierarki tipografi, dan
            menghasilkan PNG tajam 1080 × 1350 px langsung dari browser.
          </p>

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

        {/* CTA di thumb zone bawah */}
        <footer className="flex flex-col gap-2.5">
          <Link
            href="/projects/new"
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-neutral-950 shadow-lg active:scale-[0.99]"
          >
            <Plus className="h-5 w-5" />
            Buat Carousel Baru
          </Link>

          <Link
            href="/projects"
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-neutral-800 bg-neutral-900 px-5 text-sm font-bold text-neutral-200 active:scale-[0.99]"
          >
            <FolderOpen className="h-4 w-4" />
            Daftar Project {projectCount > 0 ? `(${projectCount})` : ""}
          </Link>
        </footer>
      </div>
    </main>
  );
}
