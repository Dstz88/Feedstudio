"use client";

import { toBlob } from "html-to-image";
import JSZip from "jszip";
import {
  SingleExportResult,
  SpikeSlide,
  ZipExportProgress,
  ZipExportResult,
} from "@/types/spike";
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from "@/components/renderer/SlideRenderer";

async function waitForNodeResources(node: HTMLElement): Promise<void> {
  if (typeof document !== "undefined" && "fonts" in document) {
    await document.fonts.ready;
  }

  const images = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    images.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        });
      }
      if (typeof img.decode === "function") {
        await img.decode().catch(() => {});
      }
    })
  );
}

async function measurePngDimensions(
  blob: Blob
): Promise<{ width: number; height: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const dims = await new Promise<{ width: number; height: number }>(
      (resolve, reject) => {
        const img = new Image();
        img.onload = () =>
          resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () =>
          reject(new Error("Gagal membaca dimensi PNG hasil rasterisasi."));
        img.src = url;
      }
    );
    return dims;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function yieldForUiFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 20);
    });
  });
}

export async function exportNodeToPng(
  node: HTMLElement,
  filename: string
): Promise<SingleExportResult> {
  const startedAt = performance.now();
  await waitForNodeResources(node);

  const blob = await toBlob(node, {
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    pixelRatio: 1,
    cacheBust: true,
    style: {
      transform: "none",
      transformOrigin: "top left",
    },
  });

  if (!blob) {
    throw new Error("html-to-image mengembalikan blob kosong.");
  }

  const { width, height } = await measurePngDimensions(blob);
  const durationMs = Math.round(performance.now() - startedAt);

  return {
    blob,
    filename,
    width,
    height,
    durationMs,
  };
}

export async function exportSlidesToZipSequential(
  slides: SpikeSlide[],
  getOffscreenNodeForSlide: (slide: SpikeSlide) => Promise<HTMLElement>,
  onProgress?: (progress: ZipExportProgress) => void
): Promise<ZipExportResult> {
  const startedAt = performance.now();
  const zip = new JSZip();
  const slideResults: ZipExportResult["slideResults"] = [];

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const orderStr = String(i + 1).padStart(2, "0");
    const filename = `${orderStr}-${slide.role}.png`;

    onProgress?.({
      current: i + 1,
      total: slides.length,
      label: `Merender slide ${i + 1} dari ${slides.length} (${filename})…`,
    });

    const node = await getOffscreenNodeForSlide(slide);
    const pngResult = await exportNodeToPng(node, filename);

    zip.file(filename, pngResult.blob);
    slideResults.push({
      order: i + 1,
      filename,
      width: pngResult.width,
      height: pngResult.height,
      sizeKb: Math.round(pngResult.blob.size / 1024),
    });

    // Beri jeda micro-task/frame agar UI tidak membeku dan GC Safari berjalan
    await yieldForUiFrame();
  }

  onProgress?.({
    current: slides.length,
    total: slides.length,
    label: "Membungkus file ZIP…",
  });

  const zipBlob = await zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  const durationMs = Math.round(performance.now() - startedAt);

  return {
    zipBlob,
    filename: "feedstudio-spike-10-slide.zip",
    durationMs,
    slideResults,
  };
}

export function canUseWebShareFiles(filename: string, mimeType: string): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  if (typeof navigator.canShare !== "function") {
    return false;
  }
  try {
    const testFile = new File([new Blob(["test"], { type: mimeType })], filename, {
      type: mimeType,
    });
    return navigator.canShare({ files: [testFile] });
  } catch {
    return false;
  }
}

export async function shareOrDownloadFile(
  blob: Blob,
  filename: string
): Promise<"shared" | "downloaded" | "cancelled"> {
  const mimeType = blob.type || "application/octet-stream";

  if (canUseWebShareFiles(filename, mimeType)) {
    const file = new File([blob], filename, { type: mimeType });
    try {
      await navigator.share({
        files: [file],
        title: filename,
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
      // Lanjut fallback download jika Share API gagal
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);

  return "downloaded";
}
