# Verifying a change

How to run Brew and see a change working. For layout and style checks see [UI verification](ui-verification.md). Everything runs from the repo root and needs Node 26 and pnpm 9.

## Checks

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm e2e
```

`pnpm test` needs no database. `pnpm e2e` builds and starts the app itself.

## Run the app

1. `cp .env.example .env` and set `SESSION_SECRET` to at least 32 characters (`openssl rand -hex 32`). The other values in `.env.example` work locally.
2. `docker compose up -d` starts Postgres 16 on port 5432 (user, password and database all `brew`).
3. `pnpm install`, then `pnpm db:migrate` to apply `drizzle/*.sql`.
4. `pnpm dev` serves the app at `http://localhost:4321`. Health is at `/health`.

A missing or invalid variable stops the start and names the variable. Pages that read data need Postgres running and migrated.

### Ports

| What | Port | Change with |
|---|---|---|
| `pnpm dev` and `pnpm start` | 4321 | `PORT` (keep `BASE_URL` in step) |
| `pnpm e2e` | 4173 | `E2E_PORT`, so parallel checkouts do not clash |
| Postgres (docker compose) | 5432 | edit `docker-compose.yml` and `DATABASE_URL` |

### Production build

`pnpm build && pnpm start` runs the build as it runs on Fly. `pnpm e2e` tests this build, and `/styleguide` answers 404 there.

## Login

The admin is at `/admin/login`. With the `.env.example` values the username is `admin` and the password is `brew-dev-password`. For another password: `printf '%s' "$PASSWORD" | pnpm admin:hash`, and put the output in `ADMIN_PASSWORD_HASH`. More in [Authentication](authentication.md).

## Data

There is no demo data script. `pnpm db:migrate` seeds only the two methods (V60, Espresso) and the Baratza Encore ESP grinder. Bags and brews you add in `/admin` stay in your local Postgres volume. The README screenshots show sample bags and brews entered by hand. To start over: `docker compose down -v`, then `docker compose up -d` and `pnpm db:migrate`.

Unit and service tests use the in-memory store (`src/server/store/memory.ts`) and need no data setup.

## Browser and screenshots

- Use the dev server and a browser at 390 px and 1280 px wide. `/styleguide` and `/styleguide/admin` (dev only) show the components and the admin layout.
- Playwright is a dev dependency and `pnpm e2e` uses its Chromium with the Pixel 7 device profile. If the browser is missing, install it with `pnpm exec playwright install chromium`.
- There is no screenshot script. The images in `docs/screenshots` are committed files. Capture new ones from the running app, for example with the browser devtools or `pnpm exec playwright screenshot --viewport-size=390,844 http://localhost:4321/ /tmp/home.png`. Write them outside the repo unless the README images are meant to change.
