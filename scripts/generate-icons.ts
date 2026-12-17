// Writes the PWA icons: a cream cup disc on the accent colour. Run: pnpm tsx scripts/generate-icons.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const css = readFileSync("src/styles/tokens.css", "utf8");
const hex = (name: string) => {
  const m = new RegExp(`${name}\\s*:\\s*#([0-9a-fA-F]{6})`).exec(css);
  if (!m?.[1]) throw new Error(`token ${name} missing`);
  return [0, 2, 4].map((i) => Number.parseInt((m[1] as string).slice(i, i + 2), 16));
};
const accent = hex("--color-accent");
const cream = hex("--color-bg");

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b: Buffer) => {
  let c = 0xffffffff;
  for (const x of b) c = (crcTable[(c ^ x) & 255] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};

function png(size: number, discRatio: number): Buffer {
  const rows: Buffer[] = [];
  const r = (size * discRatio) / 2;
  const c = size / 2;
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      const inside = (x - c) ** 2 + (y - c) ** 2 <= r * r;
      const px = inside ? cream : accent;
      row.set(px, 1 + x * 3);
    }
    rows.push(row);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head[8] = 8;
  head[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", png(192, 0.6));
writeFileSync("public/icons/icon-512.png", png(512, 0.6));
writeFileSync("public/icons/icon-maskable-512.png", png(512, 0.4));
writeFileSync("public/icons/apple-touch-icon.png", png(180, 0.6));
