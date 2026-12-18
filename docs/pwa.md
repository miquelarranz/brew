# PWA and mobile

- `/manifest.webmanifest` (`src/pages/manifest.webmanifest.ts`): standalone, start URL `/admin`. Colours are read from `tokens.css` (`--color-accent`, `--color-bg`), never copied.
- Icons live in `public/icons`. The source is `icon.svg` (V60 cone, `--color-note` on a `--color-block` tile), also used as the SVG favicon. `pnpm icons` (`scripts/generate-icons.ts`, uses sharp) renders `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (180 px, square) and `icon-maskable-512.png` (full bleed; the cone sits inside the 80% safe zone). Edit the SVG, run `pnpm icons` and commit both. A test checks the SVG colours against the tokens.
- `public/sw.js` only caches `/offline`. A failed navigation shows that page; no data is cached (offline use is out of scope for v1).
- Wake lock: `wake-lock-toggle.astro` on the recipe card. The button stays hidden unless `navigator.wakeLock` exists.
- Number inputs carry `inputmode` (`decimal` or `numeric`); a unit test enforces it.
