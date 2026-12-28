import { GoogleGenAI } from "@google/genai";
import { aiPlanResultSchema } from "@/core/schemas";
import { buildSystemPrompt, buildUserPrompt } from "@/server/ai/prompt";
import { AIContentPlannerProvider, PlanInput } from "@/server/ai/types";
import { AIPlanResult } from "@/types/domain";

export class GeminiPlannerError extends Error {
  public readonly statusCode: number;
  public readonly retryable: boolean;

  constructor(message: string, statusCode = 500, retryable = false) {
    super(message);
    this.name = "GeminiPlannerError";
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

export class GeminiContentPlanner implements AIContentPlannerProvider {
  public readonly providerName = "google-gemini";
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey?: string, model?: string) {
    const resolvedKey = apiKey ?? process.env.GEMINI_API_KEY;
    if (!resolvedKey) {
      throw new GeminiPlannerError(
        "Konfigurasi layanan AI belum tersedia di server.",
        503,
        false
      );
    }
    this.apiKey = resolvedKey;
    this.model = model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
  }

  async planCarousel(
    input: PlanInput,
    signal?: AbortSignal
  ): Promise<AIPlanResult> {
    const ai = new GoogleGenAI({ apiKey: this.apiKey });

    let rawText: string | undefined;
    try {
      const response = await ai.models.generateContent({
        model: this.model,
        contents: buildUserPrompt(input),
        config: {
          systemInstruction: buildSystemPrompt(),
          responseMimeType: "application/json",
          maxOutputTokens: 4096,
          temperature: 0.65,
          abortSignal: signal,
        },
      });
      rawText = response.text;
    } catch (err: unknown) {
      if (signal?.aborted) {
        throw new GeminiPlannerError(
          "Permintaan AI melebihi batas waktu 25 detik.",
          504,
          true
        );
      }

      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: unknown }).status)
          : 500;

      if (status === 429) {
        throw new GeminiPlannerError(
          "Layanan AI sedang sibuk. Silakan coba lagi beberapa saat lagi.",
          429,
          true
        );
      }

      if (status >= 500) {
        throw new GeminiPlannerError(
          "Terjadi gangguan sementara pada layanan AI.",
          502,
          true
        );
      }

      throw new GeminiPlannerError(
        "Permintaan ke layanan AI gagal diproses.",
        502,
        false
      );
    }

    if (!rawText) {
      throw new GeminiPlannerError(
        "Layanan AI tidak mengembalikan konten.",
        502,
        true
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new GeminiPlannerError(
        "Format respons AI tidak valid (bukan JSON).",
        502,
        true
      );
    }

    const validated = aiPlanResultSchema.safeParse(parsed);
    if (!validated.success) {
      throw new GeminiPlannerError(
        "Struktur outline dari AI belum memenuhi standar skema.",
        502,
        true
      );
    }

    return validated.data;
  }
}
