# UI verification

How to check a UI change before handing it over. Applies to every ticket that touches layouts, styles or pages.

## Automated

- `pnpm test` runs `src/styles/tokens.test.ts`: no raw colour, font family or radius outside `src/styles/tokens.css`.
- `pnpm e2e` runs `e2e/ui.spec.ts` against the production build:
  - public and admin layouts have no horizontal scroll at 390 px and 1280 px;
  - tabbing through a page reaches every interactive element and each shows a visible focus state;
  - `/styleguide` returns 404 in production (it is served in development only).

## Manual (390 px and 1280 px)

1. Run `pnpm dev` and open `/styleguide`; compare every component with the chosen direction in `docs/decisions/0002-visual-direction.md`.
2. Resize to 390 px: no sideways scroll, navigation within thumb reach, touch targets at least 44 px.
3. Tab through the page with the keyboard only: the focus ring is always visible.
4. Check text contrast is at least 4.5:1.
