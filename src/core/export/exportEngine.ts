"use client";

import { toBlob } from "html-to-image";
import JSZip from "jszip";
import { Slide } from "@/types/domain";
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from "@/components/renderer/SlideRenderer";

export interface ExportProgress {
  current: number;
  total: number;
  label: string;
}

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

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 16));
  });
}

export async function renderSlideNodeToPngBlob(
  node: HTMLElement
): Promise<Blob> {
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
    throw new Error("Gagal mengonversi slide menjadi PNG.");
  }
  return blob;
}

export async function exportSlidesToZip(
  slides: Slide[],
  projectSlug: string,
  getOffscreenNode: (slide: Slide) => Promise<HTMLElement>,
  onProgress?: (progress: ExportProgress) => void
): Promise<{ zipBlob: Blob; filename: string }> {
  const zip = new JSZip();

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const orderNum = String(slide.order + 1).padStart(2, "0");
    const filename = `${orderNum}-${slide.role}.png`;

    onProgress?.({
      current: i + 1,
      total: slides.length,
      label: `Merender slide ${i + 1} dari ${slides.length}…`,
    });

    const node = await getOffscreenNode(slide);
    const pngBlob = await renderSlideNodeToPngBlob(node);
    zip.file(filename, pngBlob);

    await yieldFrame();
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

  const safeSlug =
    projectSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "carousel";

  return {
    zipBlob,
    filename: `feedstudio-${safeSlug}.zip`,
  };
}

export function isWebShareFilesSupported(
  filename: string,
  mimeType: string
): boolean {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function"
  ) {
    return false;
  }
  try {
    const f = new File([new Blob(["x"], { type: mimeType })], filename, {
      type: mimeType,
    });
    return navigator.canShare({ files: [f] });
  } catch {
    return false;
  }
}

export async function deliverExportedFile(
  blob: Blob,
  filename: string
): Promise<"shared" | "downloaded" | "cancelled"> {
  const mimeType = blob.type || "application/octet-stream";

  if (isWebShareFilesSupported(filename, mimeType)) {
    const file = new File([blob], filename, { type: mimeType });
    try {
      await navigator.share({ files: [file], title: filename });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);

  return "downloaded";
}
