"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  WifiOff,
} from "lucide-react";
import {
  AIPlanResult,
  PlannedSlideOutline,
  Project,
  SlideRole,
  SourceType,
  ToneStyle,
} from "@/types/domain";
import {
  CURRENT_SCHEMA_VERSION,
  MAX_AI_INPUT_CHARS,
  MAX_SLIDES,
  MIN_SLIDES,
} from "@/core/schemas";
import {
  DocumentExtractionError,
  extractDocumentFile,
} from "@/core/documents/extractor";
import { DESIGN_PRESETS } from "@/core/design-engine/presets";
import {
  buildDesignedSlides,
  ROLE_LABELS,
} from "@/core/design-engine/layoutEngine";
import { getWorkspaceMeta, saveProject } from "@/core/storage/indexedDbRepo";

type WizardStep = 1 | 2 | 3;

const TONE_OPTIONS: Array<{ value: ToneStyle; label: string; desc: string }> = [
  { value: "edukatif", label: "Edukatif", desc: "Jelas, runtut, mudah dipahami" },
  { value: "profesional", label: "Profesional", desc: "Tajam, terstruktur, kredibel" },
  { value: "santai", label: "Santai", desc: "Akrab, ringan, komunikatif" },
  { value: "persuasif", label: "Persuasif", desc: "Memancing aksi & interaksi" },
  { value: "storytelling", label: "Storytelling", desc: "Mengalir seperti cerita" },
];

export default function NewProjectWizardPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<WizardStep>(1);
  const [sourceText, setSourceText] = useState("");
  const [sourceType, setSourceType] = useState<SourceType>("text");
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [extractInfo, setExtractInfo] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);

  // Step 2: Konfigurasi AI & Desain
  const [slideCount, setSlideCount] = useState(6);
  const [tone, setTone] = useState<ToneStyle>("edukatif");
  const [audience, setAudience] = useState("");
  const [presetId, setPresetId] = useState(DESIGN_PRESETS[0].id);
  const [aiProvider, setAiProvider] = useState<"gemini" | "ninerouter">("gemini");
  const [nineRouterModels, setNineRouterModels] = useState<string[]>([]);
  const [modelFilter, setModelFilter] = useState("");
  const [nineRouterAvailable, setNineRouterAvailable] = useState(false);
  const [geminiAvailable, setGeminiAvailable] = useState(true);
  const [selectedModel, setSelectedModel] = useState("");
  const [isOnline, setIsOnline] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Step 3: Outline Review
  const [projectTitle, setProjectTitle] = useState("Carousel Baru");
  const [outlineSlides, setOutlineSlides] = useState<PlannedSlideOutline[]>([]);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    fetch("/api/models")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.providers) return;
        const gAvail = Boolean(data.providers.gemini?.available);
        const nAvail = Boolean(data.providers.ninerouter?.available);
        const nModels: string[] = Array.isArray(data.providers.ninerouter?.models)
          ? data.providers.ninerouter.models
          : [];
        setGeminiAvailable(gAvail);
        setNineRouterAvailable(nAvail);
        setNineRouterModels(nModels);
        if (nAvail && !gAvail) {
          setAiProvider("ninerouter");
        }
        if (nModels.length > 0) {
          setSelectedModel(nModels[0]);
        } else if (data.providers.ninerouter?.defaultModel) {
          setSelectedModel(data.providers.ninerouter.defaultModel);
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setExtractError(null);
    setExtractInfo(null);
    setIsExtracting(true);
    try {
      const res = await extractDocumentFile(file);
      setSourceText(res.text);
      setSourceType(res.sourceType);
      setFileName(res.fileName);

      const notes: string[] = [
        `Berhasil mengekstrak ${res.charCount.toLocaleString("id-ID")} karakter dari ${res.fileName}.`,
      ];
      if (res.truncatedPages && res.pageCount) {
        notes.push(
          `PDF memiliki ${res.pageCount} halaman; hanya 30 halaman teks pertama yang diambil.`
        );
      }
      if (res.exceedsAiCharLimit) {
        notes.push(
          `Teks melebihi batas ${MAX_AI_INPUT_CHARS.toLocaleString("id-ID")} karakter. Anda dapat meringkasnya atau memotong ke batas maksimum sebelum dikirim ke AI.`
        );
      }
      setExtractInfo(notes.join(" "));
    } catch (err) {
      if (err instanceof DocumentExtractionError) {
        setExtractError(err.message);
      } else {
        setExtractError("Gagal membaca dokumen. Coba tempel teks secara manual.");
      }
    } finally {
      setIsExtracting(false);
    }
  };

  const trimmedLength = sourceText.trim().length;
  const exceedsLimit = trimmedLength > MAX_AI_INPUT_CHARS;

  const handleTruncateToLimit = () => {
    setSourceText((prev) => prev.trim().slice(0, MAX_AI_INPUT_CHARS));
    setExtractInfo(
      `Teks dipotong menjadi ${MAX_AI_INPUT_CHARS.toLocaleString("id-ID")} karakter pertama agar siap diproses AI.`
    );
  };

  const handleGenerateAI = async () => {
    setAiError(null);
    if (!isOnline) {
      setAiError(
        "Koneksi internet terputus. Periksa jaringan lalu coba lagi, atau lanjutkan dengan membuat slide manual."
      );
      return;
    }

    const payloadText = sourceText.trim();
    if (payloadText.length < 20) {
      setAiError("Materi minimal 20 karakter agar AI dapat menyusun outline.");
      return;
    }
    if (payloadText.length > MAX_AI_INPUT_CHARS) {
      setAiError(
        `Materi masih melebihi ${MAX_AI_INPUT_CHARS.toLocaleString("id-ID")} karakter. Silakan ringkas atau potong terlebih dahulu.`
      );
      return;
    }

    setIsGenerating(true);
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: payloadText,
          slideCount,
          tone,
          audience: audience.trim() || undefined,
          provider: aiProvider,
          model: aiProvider === "ninerouter" ? selectedModel.trim() || undefined : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (aiProvider === "ninerouter" && selectedModel) {
          setNineRouterModels((prev) => {
            const remaining = prev.filter((m) => m !== selectedModel);
            setSelectedModel(remaining[0] ?? "");
            return remaining;
          });
        }
        setAiError(data.error || "Gagal menyusun outline dengan AI.");
        return;
      }

      const plan = data.plan as AIPlanResult;
      setProjectTitle(plan.projectTitle);
      setOutlineSlides(plan.slides);
      setStep(3);
    } catch {
      setAiError(
        "Gagal menghubungi server AI. Periksa koneksi internet Anda atau lanjutkan secara manual."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleManualFallback = () => {
    const snippet = sourceText.trim().slice(0, 180);
    const manualSlides: PlannedSlideOutline[] = Array.from(
      { length: slideCount },
      (_, idx) => {
        if (idx === 0) {
          return {
            role: "cover",
            eyebrow: "TOPIK UTAMA",
            heading: "Judul Carousel Menarik Anda",
            subheading:
              snippet || "Ringkasan singkat yang memancing rasa ingin tahu.",
          };
        }
        if (idx === slideCount - 1) {
          return {
            role: "cta",
            eyebrow: "PENUTUP",
            heading: "Simpan & Bagikan Postingan Ini",
            subheading: "Tulis pendapat atau pertanyaan Anda di kolom komentar.",
            highlightPhrase: "Simpan Postingan",
          };
        }
        return {
          role: "key_point",
          eyebrow: `POIN ${idx}`,
          heading: `Poin Penting #${idx}`,
          body: "Tuliskan inti pembahasan pada slide ini secara ringkas.",
        };
      }
    );

    setProjectTitle("Draft Carousel Manual");
    setOutlineSlides(manualSlides);
    setStep(3);
  };

  const handleCreateProject = async () => {
    if (outlineSlides.length === 0) return;
    setIsCreating(true);
    try {
      const meta = await getWorkspaceMeta().catch(() => ({
        schemaVersion: CURRENT_SCHEMA_VERSION,
        defaultHandle: "@feedstudio.id",
      }));

      const now = new Date().toISOString();
      const projectId = crypto.randomUUID();
      const designedSlides = buildDesignedSlides(outlineSlides);

      const newProject: Project = {
        id: projectId,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        title: projectTitle.trim() || "Carousel Baru",
        createdAt: now,
        updatedAt: now,
        sourceMeta: {
          type: sourceType,
          fileName,
          charCount: sourceText.trim().length,
        },
        sourceExcerpt: sourceText.trim().slice(0, 300),
        presetId,
        themeOverrides: {},
        brandMeta: {
          handle: meta.defaultHandle || "@feedstudio.id",
          showSlideNumber: true,
          showSwipeIndicator: true,
        },
        slides: designedSlides,
      };

      await saveProject(newProject);
      router.push(`/studio/${projectId}`);
    } catch {
      setAiError("Gagal menyimpan project ke penyimpanan lokal.");
      setIsCreating(false);
    }
  };

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100 px-4 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 py-4">
        {/* Header + Stepper */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {step === 1 ? (
              <Link
                href="/projects"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-200"
                aria-label="Kembali"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as WizardStep) : 1))}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-200"
                aria-label="Langkah sebelumnya"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div>
              <h1 className="text-base font-extrabold">Buat Carousel Baru</h1>
              <p className="text-xs text-neutral-400">
                Langkah {step} dari 3
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((num) => (
              <span
                key={num}
                className={`h-2 w-7 rounded-full ${
                  num <= step ? "bg-amber-500" : "bg-neutral-800"
                }`}
              />
            ))}
          </div>
        </header>

        {/* LANGKAH 1: INPUT MATERI / UPLOAD DOKUMEN */}
        {step === 1 && (
          <section className="flex flex-col gap-3.5">
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Sumber Materi
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isExtracting}
                  className="flex min-h-10 items-center gap-1.5 rounded-xl border border-neutral-700 bg-neutral-800 px-3 text-xs font-bold text-neutral-100 active:scale-95"
                >
                  {isExtracting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  Unggah Dokumen
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.docx,.pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              <p className="mb-3 text-xs text-neutral-400">
                Mendukung <strong>.txt / .md</strong> (maks 1 MB) dan{" "}
                <strong>.docx / .pdf teks</strong> (maks 10 MB, 30 halaman).
              </p>

              <textarea
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                rows={9}
                placeholder="Tempel catatan, artikel, rangkuman kuliah, atau draf ide Anda di sini…"
                className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-3 text-neutral-100 placeholder:text-neutral-500 focus:border-amber-500 focus:outline-none"
              />

              <div className="mt-2 flex items-center justify-between text-xs">
                <span
                  className={
                    exceedsLimit ? "font-bold text-red-400" : "text-neutral-400"
                  }
                >
                  {trimmedLength.toLocaleString("id-ID")} /{" "}
                  {MAX_AI_INPUT_CHARS.toLocaleString("id-ID")} karakter
                </span>
                {exceedsLimit && (
                  <button
                    type="button"
                    onClick={handleTruncateToLimit}
                    className="font-bold text-amber-400 underline"
                  >
                    Potong ke 20.000 karakter
                  </button>
                )}
              </div>
            </div>

            {extractInfo && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-800/60 bg-amber-950/30 p-3 text-xs text-amber-200">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>{extractInfo}</span>
              </div>
            )}

            {extractError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-800 bg-red-950/50 p-3 text-xs text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{extractError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={trimmedLength < 20 || isExtracting}
              onClick={() => setStep(2)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-neutral-950 disabled:opacity-40"
            >
              Lanjut ke Pengaturan AI
              <ArrowRight className="h-4 w-4" />
            </button>
          </section>
        )}

        {/* LANGKAH 2: KONFIGURASI AI & PRESET */}
        {step === 2 && (
          <section className="flex flex-col gap-4">
            {!isOnline && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-800 bg-amber-950/40 p-3 text-xs text-amber-200">
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Anda sedang offline. Anda masih bisa melanjutkan dengan mode
                  manual tanpa AI.
                </span>
              </div>
            )}

            <div className="flex flex-col gap-4 rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-300">
                    Jumlah Slide
                  </span>
                  <span className="rounded-md bg-neutral-800 px-2 py-0.5 font-mono text-xs font-bold text-amber-400">
                    {slideCount} slide
                  </span>
                </div>
                <input
                  type="range"
                  min={MIN_SLIDES}
                  max={MAX_SLIDES}
                  value={slideCount}
                  onChange={(e) => setSlideCount(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-bold text-neutral-300">
                  Gaya Bahasa
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTone(opt.value)}
                      className={`min-h-11 rounded-xl border p-2.5 text-left transition ${
                        tone === opt.value
                          ? "border-amber-500 bg-amber-500/10 text-amber-200"
                          : "border-neutral-800 bg-neutral-950 text-neutral-300"
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p className="text-[11px] text-neutral-400">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-neutral-300">
                  Target Audiens (Opsional)
                </span>
                <input
                  type="text"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  placeholder="Mis. mahasiswa, kreator pemula, tim produk"
                  className="min-h-11 rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-neutral-100 placeholder:text-neutral-500 focus:border-amber-500 focus:outline-none"
                />
              </label>

              <div>
                <span className="mb-2 block text-xs font-bold text-neutral-300">
                  Provider & Model AI
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAiProvider("gemini")}
                    className={`min-h-11 rounded-xl border p-2.5 text-left ${
                      aiProvider === "gemini"
                        ? "border-amber-500 bg-amber-500/10 text-amber-200"
                        : "border-neutral-800 bg-neutral-950 text-neutral-300"
                    }`}
                  >
                    <p className="text-xs font-bold">Google Gemini</p>
                    <p className="text-[11px] text-neutral-400">
                      {geminiAvailable ? "Siap digunakan" : "Belum dikonfigurasi"}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiProvider("ninerouter")}
                    className={`min-h-11 rounded-xl border p-2.5 text-left ${
                      aiProvider === "ninerouter"
                        ? "border-amber-500 bg-amber-500/10 text-amber-200"
                        : "border-neutral-800 bg-neutral-950 text-neutral-300"
                    }`}
                  >
                    <p className="text-xs font-bold">9Router Proxy</p>
                    <p className="text-[11px] text-neutral-400">
                      {nineRouterAvailable
                        ? `${nineRouterModels.length || 1} model tersedia`
                        : "Belum dikonfigurasi"}
                    </p>
                  </button>
                </div>

                {aiProvider === "ninerouter" && (
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    {nineRouterModels.length > 0 ? (
                      <>
                        {nineRouterModels.length > 15 && (
                          <input
                            type="search"
                            value={modelFilter}
                            onChange={(e) => {
                              const q = e.target.value;
                              setModelFilter(q);
                              const firstMatch = nineRouterModels.find((m) =>
                                m.toLowerCase().includes(q.trim().toLowerCase())
                              );
                              if (firstMatch) setSelectedModel(firstMatch);
                            }}
                            placeholder={`Filter ${nineRouterModels.length} model (mis. kimi, qfmodel, flash)…`}
                            className="min-h-10 w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-xs text-neutral-100 placeholder:text-neutral-500"
                          />
                        )}
                        <select
                          value={selectedModel}
                          onChange={(e) => setSelectedModel(e.target.value)}
                          className="min-h-11 w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-neutral-100"
                        >
                          {nineRouterModels
                            .filter((m) =>
                              m
                                .toLowerCase()
                                .includes(modelFilter.trim().toLowerCase())
                            )
                            .slice(0, 150)
                            .map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                        </select>
                      </>
                    ) : (
                      <input
                        type="text"
                        value={selectedModel}
                        onChange={(e) => setSelectedModel(e.target.value)}
                        placeholder="Nama model 9Router (mis. kimi-k2.7)"
                        className="min-h-11 w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-neutral-100 placeholder:text-neutral-500"
                      />
                    )}
                  </div>
                )}
              </div>

              <div>
                <span className="mb-2 block text-xs font-bold text-neutral-300">
                  Preset Visual Awal
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {DESIGN_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setPresetId(preset.id)}
                      className={`flex min-h-11 items-center gap-2.5 rounded-xl border p-2.5 text-left ${
                        presetId === preset.id
                          ? "border-amber-500 bg-neutral-800"
                          : "border-neutral-800 bg-neutral-950"
                      }`}
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-neutral-700"
                        style={{ backgroundColor: preset.background }}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: preset.accent }}
                        />
                      </span>
                      <span className="truncate text-xs font-bold">
                        {preset.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {aiError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-800 bg-red-950/50 p-3 text-xs text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{aiError}</span>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleGenerateAI}
                disabled={isGenerating}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-neutral-950 disabled:opacity-50"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {isGenerating
                  ? aiProvider === "ninerouter"
                    ? `Menyusun Outline (${selectedModel || "9Router"})…`
                    : "Menyusun Outline dengan Gemini…"
                  : "Susun Outline dengan AI"}
              </button>

              <button
                type="button"
                onClick={handleManualFallback}
                disabled={isGenerating}
                className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-neutral-800 bg-neutral-900 px-4 text-xs font-bold text-neutral-300"
              >
                Lanjut Buat Outline Manual Tanpa AI
              </button>
            </div>
          </section>
        )}

        {/* LANGKAH 3: REVIEW & EDIT OUTLINE */}
        {step === 3 && (
          <section className="flex flex-col gap-3.5">
            <label className="flex flex-col gap-1.5 rounded-2xl border border-neutral-800 bg-neutral-900 p-3.5">
              <span className="text-xs font-bold text-neutral-400">
                Judul Project
              </span>
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="min-h-11 rounded-xl border border-neutral-800 bg-neutral-950 px-3 font-bold text-neutral-100 focus:border-amber-500 focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-2.5">
              {outlineSlides.map((slide, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-2 rounded-2xl border border-neutral-800 bg-neutral-900 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-amber-400">
                      Slide {idx + 1}
                    </span>
                    <select
                      value={slide.role}
                      onChange={(e) => {
                        const role = e.target.value as SlideRole;
                        setOutlineSlides((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, role } : s))
                        );
                      }}
                      className="min-h-10 rounded-lg border border-neutral-800 bg-neutral-950 px-2 text-xs font-semibold text-neutral-200"
                    >
                      {Object.entries(ROLE_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={slide.heading}
                    onChange={(e) => {
                      const heading = e.target.value;
                      setOutlineSlides((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, heading } : s))
                      );
                    }}
                    className="min-h-11 rounded-xl border border-neutral-800 bg-neutral-950 px-3 text-sm font-bold text-neutral-100"
                    placeholder="Judul slide"
                  />

                  {slide.body !== undefined && (
                    <textarea
                      rows={2}
                      value={slide.body}
                      onChange={(e) => {
                        const body = e.target.value;
                        setOutlineSlides((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, body } : s))
                        );
                      }}
                      className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2.5 text-neutral-200"
                      placeholder="Isi ringkas"
                    />
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCreateProject}
              disabled={isCreating}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-neutral-950 disabled:opacity-50"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              {isCreating ? "Menyiapkan Studio…" : "Masuk ke Studio Editor"}
            </button>
          </section>
        )}
      </div>
    </main>
  );
}
