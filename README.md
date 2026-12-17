# Brew

A single Astro SSR app on Postgres, deployed on Fly.

## Quick start

```sh
cp .env.example .env     # set SESSION_SECRET (openssl rand -hex 32)
docker compose up -d     # local Postgres
pnpm install
pnpm db:migrate
pnpm dev                 # http://localhost:4321, health at /health
```

Starting without a required variable stops with a message naming it.

Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e`. See `CLAUDE.md` for the layout and conventions, and `docs/` for architecture.

The UI follows the Warm Editorial direction (`docs/decisions/0002-visual-direction.md`). In development, `/styleguide` shows the components and `/styleguide/admin` the admin layout; production answers 404.

The admin home (`/admin`) shows the open bag (switchable with `?bag=<id>`), the best brew per method (or the latest, labelled) as a recipe card with a "Brew again" link, and the last five brews. The picking rule lives in `src/server/services/home.ts`.
