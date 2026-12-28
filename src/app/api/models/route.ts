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
  const defaultNineModel = process.env.NINEROUTER_MODEL || "kimi-k2.7";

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
          nineRouterModels = json.data
            .map((m) => m.id)
            .filter((id): id is string => typeof id === "string" && id.length > 0);
        }
      }
    } catch {
      // Fallback ke daftar kosong / default model jika /models tidak merespons cepat
    } finally {
      clearTimeout(timer);
    }

    if (
      defaultNineModel &&
      !nineRouterModels.includes(defaultNineModel)
    ) {
      nineRouterModels = [defaultNineModel, ...nineRouterModels];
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
