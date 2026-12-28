// Sliding-window rate limiter server-side untuk /api/plan
// Catatan produksi multi-instance: ganti store Map ini dengan Redis / Upstash.

interface WindowEntry {
  timestamps: number[];
}

const WINDOW_MS = 60_000; // 1 menit
const MAX_REQUESTS_PER_WINDOW = 8;

const store = new Map<string, WindowEntry>();

export function checkRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
} {
  const now = Date.now();
  const cutoff = now - WINDOW_MS;
  const entry = store.get(clientKey) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = entry.timestamps[0];
    const retryAfterMs = Math.max(1000, oldest + WINDOW_MS - now);
    store.set(clientKey, entry);
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      remaining: 0,
    };
  }

  entry.timestamps.push(now);
  store.set(clientKey, entry);

  // Pembersihan berkala agar Map tidak tumbuh tanpa batas
  if (store.size > 500) {
    for (const [key, val] of store.entries()) {
      if (val.timestamps.every((ts) => ts <= cutoff)) {
        store.delete(key);
      }
    }
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: MAX_REQUESTS_PER_WINDOW - entry.timestamps.length,
  };
}
