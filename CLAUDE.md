# Brew

Brew is one Astro SSR app on Postgres, deployed on Fly. See `README.md` for the overview.

## Layout

- `src/pages`: Astro pages and thin route files (`health.ts` is `GET /health`)
- `src/layouts`, `src/components`, `src/styles`: layouts, components and CSS. `tokens.css` is the only place with raw colours, fonts and radii (a test enforces it). `/styleguide` (dev only) shows the components; see `docs/ui-verification.md`
- `src/server/handlers`, `services`, `store`, `db`: the server layers; `src/server/runtime.ts` wires the pg stores into handlers for the pages; `docs/public-site.md` covers the public pages
- `src/server/config.ts`, `check-env.ts`: environment loading, fails fast naming the variable
- `src/server/auth`, `docs/authentication.md`: single-user admin login (see the doc); new `src/pages/admin` files must be listed in `admin-routes.ts`
- `drizzle/`: plain SQL migrations, applied by `src/server/migrate.ts`
- `e2e/`: Playwright tests against the production build
- `src/pwa`, `public/sw.js`: manifest, wake lock and offline page, see `docs/pwa.md`
- `docs/`: index in `docs/README.md`; architecture and decision records

## Commands (run from the repo root)

```sh
pnpm install      # install, sets up the pre-commit hook
pnpm dev          # Astro dev server (checks required env vars first)
pnpm lint         # Biome check
pnpm format       # Biome format --write
pnpm typecheck    # astro check
pnpm test         # Vitest
pnpm e2e          # Playwright (builds and starts the app)
pnpm build        # production build
pnpm start        # run the built server
pnpm db:migrate   # apply drizzle/*.sql to DATABASE_URL
docker compose up -d   # local Postgres
```

Needs Node 26 (`.nvmrc`) and pnpm 9.

## Layering (src/server)

`handlers -> services -> store`. Handlers do HTTP only, services hold business rules with no HTTP or SQL, the store is the only code touching the database. Services depend on a store interface with a memory implementation (tests) and a pg implementation (Drizzle).

## Conventions

- TypeScript strict with `noUncheckedIndexedAccess`.
- Biome is the only linter and formatter.
- All file names are kebab-case. Biome enforces it.
- Migrations are plain SQL files in `drizzle/`.
- Configuration only through environment variables (`.env.example` lists them).
- Tests are required and written first (Vitest), including failure paths.
- Conventional commits: `feat(MIQ-nn): lowercase description`.
- `fly.toml` is the only Fly-specific file.

## Definition of done

Acceptance criteria met, lint, typecheck, tests and build green, docs updated (README and this file).

## Do not

- Commit secrets (gitleaks scans every PR).
- Use vendor-specific Postgres features.
- Skip or disable checks to get green.
