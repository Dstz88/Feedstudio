import { aiPlanResultSchema } from "@/core/schemas";
import { GeminiPlannerError } from "@/server/ai/geminiAdapter";
import { buildSystemPrompt, buildUserPrompt } from "@/server/ai/prompt";
import { AIContentPlannerProvider, PlanInput } from "@/server/ai/types";
import { AIPlanResult } from "@/types/domain";

export function normalizeNineRouterBaseUrl(raw: string): string {
  let url = raw.trim().replace(/\/+$/, "");
  if (!url) return "";
  url = url.replace(/\/chat\/completions$/i, "");
  url = url.replace(/\/models$/i, "");
  if (!/\/v1$/i.test(url)) {
    url = `${url}/v1`;
  }
  return url;
}

function extractJsonObject(raw: string): string {
  // Hapus blok <think>...</think> jika model mengembalikan reasoning
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenceMatch = withoutThink.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : withoutThink;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  const sliced =
    firstBrace !== -1 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  // Bersihkan trailing comma sebelum } atau ]
  return sliced.replace(/,\s*([}\]])/g, "$1");
}

function parseSseContent(rawSse: string): string | undefined {
  const chunks: string[] = [];
  for (const line of rawSse.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const dataStr = trimmed.slice(5).trim();
    if (!dataStr || dataStr === "[DONE]") continue;
    try {
      const obj = JSON.parse(dataStr) as {
        choices?: Array<{
          delta?: { content?: string };
          message?: { content?: string };
        }>;
      };
      const delta = obj.choices?.[0]?.delta?.content;
      const msg = obj.choices?.[0]?.message?.content;
      if (typeof delta === "string") chunks.push(delta);
      else if (typeof msg === "string") chunks.push(msg);
    } catch {
      // abaikan chunk SSE non-JSON
    }
  }
  return chunks.length > 0 ? chunks.join("") : undefined;
}

export class NineRouterContentPlanner implements AIContentPlannerProvider {
  public readonly providerName = "ninerouter";
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly model: string;

  constructor(baseUrl?: string, apiKey?: string, model?: string) {
    const resolvedBase = normalizeNineRouterBaseUrl(
      baseUrl ?? process.env.NINEROUTER_BASE_URL ?? ""
    );
    const resolvedKey = apiKey ?? process.env.NINEROUTER_API_KEY ?? "";
    const resolvedModel =
      model?.trim() || process.env.NINEROUTER_MODEL || "Kirik";

    if (!resolvedBase || !resolvedKey) {
      throw new GeminiPlannerError(
        "Konfigurasi 9Router (NINEROUTER_BASE_URL / NINEROUTER_API_KEY) belum tersedia di server.",
        503,
        false
      );
    }

    this.baseUrl = resolvedBase;
    this.apiKey = resolvedKey;
    this.model = resolvedModel;
  }

  async planCarousel(
    input: PlanInput,
    signal?: AbortSignal
  ): Promise<AIPlanResult> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: buildSystemPrompt() },
            { role: "user", content: buildUserPrompt(input) },
          ],
          temperature: 0.65,
          max_tokens: 4096,
          stream: false,
        }),
        signal,
      });
    } catch {
      if (signal?.aborted) {
        throw new GeminiPlannerError(
          "Permintaan ke 9Router melebihi batas waktu (55 detik). Coba pilih model lain yang lebih cepat (mis. gemini-2.5-flash atau gpt-4o-mini).",
          504,
          false
        );
      }
      throw new GeminiPlannerError(
        "Gagal menghubungi server 9Router. Pastikan Tunnel/Funnel aktif.",
        502,
        true
      );
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new GeminiPlannerError(
          "Model 9Router sedang mencapai batas rate limit. Coba lagi sebentar.",
          429,
          true
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new GeminiPlannerError(
          "API key 9Router ditolak oleh server proxy.",
          502,
          false
        );
      }
      if (response.status === 404) {
        throw new GeminiPlannerError(
          `Model "${this.model}" tidak ditemukan di 9Router (404). Pilih model lain dari daftar filter.`,
          404,
          false
        );
      }
      let detail = "";
      try {
        const errBody = (await response.json()) as {
          error?: { message?: string } | string;
          message?: string;
        };
        const rawMsg =
          typeof errBody?.error === "string"
            ? errBody.error
            : errBody?.error?.message ?? errBody?.message ?? "";
        if (rawMsg) {
          detail = ` (${rawMsg.slice(0, 120)})`;
        }
      } catch {
        // abaikan jika body error bukan JSON
      }

      throw new GeminiPlannerError(
        `9Router mengembalikan status error (${response.status})${detail}.`,
        502,
        response.status >= 500
      );
    }

    const rawBody = await response.text();
    let content: string | undefined;

    if (rawBody.trimStart().startsWith("data:")) {
      content = parseSseContent(rawBody);
    } else {
      let payload: unknown;
      try {
        payload = JSON.parse(rawBody);
      } catch {
        throw new GeminiPlannerError(
          "Respons dari 9Router bukan JSON yang valid.",
          502,
          true
        );
      }

      content =
        typeof payload === "object" &&
        payload !== null &&
        "choices" in payload &&
        Array.isArray((payload as { choices?: unknown }).choices)
          ? (
              payload as {
                choices: Array<{ message?: { content?: unknown } }>;
              }
            ).choices[0]?.message?.content as string | undefined
          : undefined;
    }

    if (typeof content !== "string" || !content.trim()) {
      throw new GeminiPlannerError(
        "Model 9Router tidak mengembalikan konten teks.",
        502,
        true
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(extractJsonObject(content));
    } catch {
      throw new GeminiPlannerError(
        "Format output model 9Router bukan JSON yang valid.",
        502,
        true
      );
    }

    const validated = aiPlanResultSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new GeminiPlannerError(
        "Struktur outline dari 9Router belum sesuai skema FeedStudio.",
        502,
        true
      );
    }

    return validated.data;
  }
}
