import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { tokenColor } from "./manifest";

const tokens = readFileSync("src/styles/tokens.css", "utf8");
const svg = readFileSync("public/icons/icon.svg", "utf8");

describe("app icons", () => {
  it("source svg uses the block and note tokens", () => {
    expect(svg).toContain(tokenColor(tokens, "--color-block"));
    expect(svg).toContain(tokenColor(tokens, "--color-note"));
  });

  it.each([
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["apple-touch-icon.png", 180],
    ["icon-maskable-512.png", 512],
  ])("%s is %i px with a full-bleed tile and the cone", async (file, size) => {
    const img = sharp(`public/icons/${file}`);
    const meta = await img.metadata();
    expect([meta.width, meta.height]).toEqual([size, size]);
    const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => [
      ...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3),
    ];
    expect(px(0, 0)).toEqual([0x3a, 0x24, 0x17]);
    expect(px(size - 1, size - 1)).toEqual([0x3a, 0x24, 0x17]);
    expect(px(size / 2, Math.round(size * 0.4))).toEqual([0xf3, 0xd3, 0xb6]);
  });

  it("is linked as svg favicon in the head", () => {
    const head = readFileSync("src/components/pwa-head.astro", "utf8");
    expect(head).toContain('rel="icon" href="/icons/icon.svg" type="image/svg+xml"');
  });
});
