import { describe, expect, it } from "vitest";
import { buildManifest, tokenColor } from "./manifest";

const css = ":root {\n  --color-bg: #faf1e3;\n  --color-accent: #a8431f;\n}";

describe("tokenColor", () => {
  it("reads a colour token", () => {
    expect(tokenColor(css, "--color-accent")).toBe("#a8431f");
  });
  it("throws naming a missing token", () => {
    expect(() => tokenColor(css, "--color-nope")).toThrow("--color-nope");
  });
});

describe("buildManifest", () => {
  const m = buildManifest(css);
  it("starts at /admin in standalone mode", () => {
    expect(m.start_url).toBe("/admin");
    expect(m.display).toBe("standalone");
  });
  it("takes its colours from the tokens", () => {
    expect(m.theme_color).toBe("#a8431f");
    expect(m.background_color).toBe("#faf1e3");
  });
  it("lists 192, 512 and maskable icons", () => {
    expect(m.icons.map((i) => `${i.sizes}:${i.purpose}`)).toEqual([
      "192x192:any",
      "512x512:any",
      "512x512:maskable",
    ]);
  });
});
