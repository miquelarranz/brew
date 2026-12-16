export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

export type RateLimiter = {
  /** Says whether `key` is over the limit, without counting. */
  check(key: string): RateLimitResult;
  /** Counts one (failed) attempt for `key`. */
  hit(key: string): void;
};

/** Fixed-window counter per key, in memory (one machine; a restart only resets the counters). */
export function createRateLimiter(
  limit: number,
  windowMs: number,
  now: () => number = Date.now,
): RateLimiter {
  const windows = new Map<string, { start: number; count: number }>();
  return {
    check(key) {
      const t = now();
      const w = windows.get(key);
      if (!w || t - w.start >= windowMs || w.count < limit) return { ok: true };
      return {
        ok: false,
        retryAfterSeconds: Math.max(1, Math.ceil((w.start + windowMs - t) / 1000)),
      };
    },
    hit(key) {
      const t = now();
      if (windows.size > 10_000) {
        for (const [k, w] of windows) if (t - w.start >= windowMs) windows.delete(k);
      }
      let w = windows.get(key);
      if (!w || t - w.start >= windowMs) {
        w = { start: t, count: 0 };
        windows.set(key, w);
      }
      w.count += 1;
    },
  };
}

/** Fly's proxy sets `fly-client-ip`; `X-Forwarded-For` is never trusted (a client can send it). */
export const clientKey = (request: Request): string =>
  request.headers.get("fly-client-ip") ?? "unknown";
