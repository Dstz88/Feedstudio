import { AIPlanResult, ToneStyle } from "@/types/domain";

export interface PlanInput {
  sourceText: string;
  slideCount: number;
  tone: ToneStyle;
  audience?: string;
  goal?: string;
}

export interface AIContentPlannerProvider {
  readonly providerName: string;
  planCarousel(input: PlanInput, signal?: AbortSignal): Promise<AIPlanResult>;
}
