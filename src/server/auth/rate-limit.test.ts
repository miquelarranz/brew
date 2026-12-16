import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("rate limiter", () => {
  it("blocks after the limit and reports Retry-After", () => {
    let t = 0;
    const l = createRateLimiter(2, 60_000, () => t);
    l.hit("ip");
    l.hit("ip");
    t = 10_000;
    const blocked = l.check("ip");
    expect(blocked).toEqual({ ok: false, retryAfterSeconds: 50 });
  });

  it("keys are independent and the window resets", () => {
    let t = 0;
    const l = createRateLimiter(1, 1000, () => t);
    l.hit("a");
    expect(l.check("a").ok).toBe(false);
    expect(l.check("b").ok).toBe(true);
    t = 1000;
    expect(l.check("a").ok).toBe(true);
  });
});
