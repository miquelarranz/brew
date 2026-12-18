# PWA and mobile

- `/manifest.webmanifest` (`src/pages/manifest.webmanifest.ts`): standalone, start URL `/admin`. Colours are read from `tokens.css` (`--color-accent`, `--color-bg`), never copied.
- Icons live in `public/icons`; regenerate with `pnpm tsx scripts/generate-icons.ts` after a palette change.
- `public/sw.js` only caches `/offline`. A failed navigation shows that page; no data is cached (offline use is out of scope for v1).
- Wake lock: `wake-lock-toggle.astro` on the recipe card. The button stays hidden unless `navigator.wakeLock` exists.
- Number inputs carry `inputmode` (`decimal` or `numeric`); a unit test enforces it.
