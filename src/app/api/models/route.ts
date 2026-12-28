import { connection, NextResponse } from "next/server";
import { normalizeNineRouterBaseUrl } from "@/server/ai/nineRouterAdapter";

export async function GET() {
  await connection();
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const nineBase = normalizeNineRouterBaseUrl(
    process.env.NINEROUTER_BASE_URL ?? ""
  );
  const nineKey = process.env.NINEROUTER_API_KEY ?? "";
  const hasNineRouter = Boolean(nineBase && nineKey);
  const defaultNineModel = process.env.NINEROUTER_MODEL || "Kirik";

  let nineRouterModels: string[] = [];

  if (hasNineRouter) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`${nineBase}/models`, {
        headers: {
          Authorization: `Bearer ${nineKey}`,
        },
        signal: controller.signal,
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{ id?: string }>;
        };
        if (Array.isArray(json.data)) {
          const isUnsupportedOrPaidModel = (id: string): boolean => {
            const lower = id.toLowerCase();
            // Abaikan combo (sering timeout) & model non-teks/embedding/audio/image
            if (
              lower === "combo" ||
              /(embed|whisper|tts|dall-e|imagen|flux|moderation|rerank|transcribe|speech|audio|video|sora|veo)/.test(
                lower
              )
            ) {
              return true;
            }
            // Abaikan aggregator berbayar kecuali varian :free
            if (
              (lower.startsWith("openrouter/") ||
                lower.startsWith("kilocode/") ||
                lower.startsWith("kilogateway/")) &&
              !lower.includes(":free")
            ) {
              return true;
            }
            // Abaikan prefix provider yang umumnya tidak terhubung / berbayar khusus
            if (
              /^(ag|antigravity|cc|claude|codex|chatgpt|cursor|cline|clinepass|minimax|muse|zai|qoder-cn|codebuddy-cn)\//.test(
                lower
              )
            ) {
              return true;
            }
            return false;
          };

          nineRouterModels = json.data
            .map((m) => m.id)
            .filter(
              (id): id is string =>
                typeof id === "string" &&
                id.length > 0 &&
                !isUnsupportedOrPaidModel(id)
            );
        }
      }
    } catch {
      // Fallback ke daftar kosong / default model jika /models tidak merespons cepat
    } finally {
      clearTimeout(timer);
    }

    if (nineRouterModels.length === 0 && defaultNineModel) {
      nineRouterModels = [defaultNineModel];
    } else if (nineRouterModels.length > 1) {
      // Prioritaskan provider OAuth / Free Tier & model :free di atas model berbayar aggregator
      const scoreModel = (id: string): number => {
        const lower = id.toLowerCase();
        if (lower === "combo") return 50;
        if (
          (lower.startsWith("openrouter/") ||
            lower.startsWith("kilocode/") ||
            lower.startsWith("kilogateway/")) &&
          !lower.includes(":free")
        ) {
          return 100;
        }
        if (lower.includes(":free")) return 20;
        return 0; // OAuth / Free Tier langsung (gh/, gc/, kimi/, nv/, ollama/, dll.)
      };
      nineRouterModels = [...nineRouterModels].sort(
        (a, b) => scoreModel(a) - scoreModel(b)
      );
    }
  }

  return NextResponse.json({
    providers: {
      gemini: {
        available: hasGemini,
        defaultModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      },
      ninerouter: {
        available: hasNineRouter,
        defaultModel: defaultNineModel,
        models: nineRouterModels,
      },
    },
  });
}
