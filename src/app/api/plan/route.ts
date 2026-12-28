import { NextRequest, NextResponse } from "next/server";
import { planRequestSchema } from "@/core/schemas";
import { GeminiContentPlanner, GeminiPlannerError } from "@/server/ai/geminiAdapter";
import { NineRouterContentPlanner } from "@/server/ai/nineRouterAdapter";
import { runContentPlanner } from "@/server/ai/plannerService";
import { checkRateLimit } from "@/server/ai/rateLimiter";

const MAX_BODY_BYTES = 64 * 1024; // 64 KB guard untuk payload JSON
export const maxDuration = 60;

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") ?? "local-client";
}

export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type harus application/json." },
      { status: 415 }
    );
  }

  const clientKey = getClientIp(req);
  const rate = checkRateLimit(clientKey);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan ke AI. Coba lagi dalam ${rate.retryAfterSeconds} detik.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json(
      { error: "Gagal membaca body permintaan." },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "Ukuran payload permintaan melebihi batas maksimum." },
      { status: 413 }
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Body permintaan bukan JSON yang valid." },
      { status: 400 }
    );
  }

  const validated = planRequestSchema.safeParse(parsedBody);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0]?.message;
    return NextResponse.json(
      { error: firstIssue || "Data input tidak valid." },
      { status: 400 }
    );
  }

  try {
    const selectedProvider =
      validated.data.provider === "ninerouter"
        ? new NineRouterContentPlanner(undefined, undefined, validated.data.model)
        : new GeminiContentPlanner();

    const plan = await runContentPlanner(validated.data, selectedProvider);
    return NextResponse.json(
      { plan },
      {
        status: 200,
        headers: { "X-RateLimit-Remaining": String(rate.remaining) },
      }
    );
  } catch (err) {
    if (err instanceof GeminiPlannerError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.statusCode }
      );
    }

    return NextResponse.json(
      {
        error:
          "Terjadi gangguan saat menyusun outline dengan AI. Silakan coba lagi atau lanjutkan secara manual.",
      },
      { status: 500 }
    );
  }
}

export function GET() {
  return NextResponse.json(
    { error: "Metode tidak diizinkan. Gunakan POST." },
    { status: 405, headers: { Allow: "POST" } }
  );
}

export function PUT() {
  return NextResponse.json(
    { error: "Metode tidak diizinkan. Gunakan POST." },
    { status: 405, headers: { Allow: "POST" } }
  );
}

export function DELETE() {
  return NextResponse.json(
    { error: "Metode tidak diizinkan. Gunakan POST." },
    { status: 405, headers: { Allow: "POST" } }
  );
}
