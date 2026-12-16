import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// tokens.css is the only place with raw colours, fonts and radii.
const root = join(import.meta.dirname, "..");
const allowed = join(root, "styles", "tokens.css");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "server" ? [] : files(path);
    return /\.(css|astro)$/.test(name) ? [path] : [];
  });
}

const rules: [string, RegExp][] = [
  ["hex colour", /(?<=[:\s,(])#[0-9a-fA-F]{3,8}(?=[\s;,)])/g],
  ["colour function", /\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\(/g],
  ["font-family literal", /font-family\s*:\s*(?!\s|var\()/g],
  ["border-radius literal", /border-radius\s*:\s*(?!\s|var\(|0\b|inherit)/g],
];

describe("design tokens", () => {
  it("keeps raw colours, fonts and radii inside tokens.css", () => {
    const found: string[] = [];
    for (const file of files(root).filter((f) => f !== allowed)) {
      const text = readFileSync(file, "utf8");
      for (const [label, re] of rules) {
        if (re.test(text)) found.push(`${relative(root, file)}: ${label}`);
        re.lastIndex = 0;
      }
    }
    expect(found).toEqual([]);
  });
});
