import { describe, expect, it, vi } from "vitest";
import { createWakeLockToggle, wakeLockSupported } from "./wake-lock";

function fake() {
  const release = vi.fn(async () => {});
  const nav = { wakeLock: { request: vi.fn(async () => ({ release })) } };
  return { nav, release };
}

describe("wakeLockSupported", () => {
  it("is false without the API", () => expect(wakeLockSupported({})).toBe(false));
  it("is true with it", () => expect(wakeLockSupported(fake().nav)).toBe(true));
});

describe("createWakeLockToggle", () => {
  it("acquires then releases", async () => {
    const { nav, release } = fake();
    const t = createWakeLockToggle(nav);
    expect(await t.toggle()).toBe(true);
    expect(await t.toggle()).toBe(false);
    expect(release).toHaveBeenCalledOnce();
  });
  it("stays off when the request is refused", async () => {
    const nav = {
      wakeLock: {
        request: vi.fn(async () => {
          throw new Error("denied");
        }),
      },
    };
    const t = createWakeLockToggle(nav);
    expect(await t.toggle()).toBe(false);
  });
});
