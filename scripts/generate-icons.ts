// Renders the PWA icons from public/icons/icon.svg. Run: pnpm icons
import { readFileSync } from "node:fs";
import sharp from "sharp";

const svg = readFileSync("public/icons/icon.svg");
const targets: Record<string, number> = {
  "icon-192.png": 192,
  "icon-512.png": 512,
  "apple-touch-icon.png": 180,
  "icon-maskable-512.png": 512,
};

for (const [file, size] of Object.entries(targets)) {
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(`public/icons/${file}`);
}
