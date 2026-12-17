import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

it("every number input asks for a numeric keyboard", () => {
  const dir = import.meta.dirname;
  const bad: string[] = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".astro"))) {
    for (const tag of readFileSync(join(dir, f), "utf8").match(/<input[^>]*type="number"[^>]*>/g) ??
      []) {
      if (!/inputmode="(numeric|decimal)"/.test(tag)) bad.push(`${f}: ${tag.slice(0, 60)}`);
    }
  }
  expect(bad).toEqual([]);
});
