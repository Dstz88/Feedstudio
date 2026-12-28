import {
  GeminiContentPlanner,
  GeminiPlannerError,
} from "@/server/ai/geminiAdapter";
import { AIContentPlannerProvider, PlanInput } from "@/server/ai/types";
import { AIPlanResult } from "@/types/domain";

const GEMINI_TIMEOUT_MS = 25_000;
const NINEROUTER_TIMEOUT_MS = 55_000;
const MAX_ATTEMPTS = 2; // 1 permintaan awal + maks 1 retry untuk kegagalan transien

export async function runContentPlanner(
  input: PlanInput,
  provider?: AIContentPlannerProvider
): Promise<AIPlanResult> {
  const activeProvider = provider ?? new GeminiContentPlanner();
  const timeoutMs =
    activeProvider.providerName === "ninerouter"
      ? NINEROUTER_TIMEOUT_MS
      : GEMINI_TIMEOUT_MS;
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const result = await activeProvider.planCarousel(input, controller.signal);
      clearTimeout(timer);
      return result;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;

      const isRetryable =
        err instanceof GeminiPlannerError ? err.retryable : false;

      if (!isRetryable || attempt === MAX_ATTEMPTS) {
        throw err;
      }
    }
  }

  throw lastError;
}
