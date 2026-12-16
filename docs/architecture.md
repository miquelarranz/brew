# Architecture

One Astro SSR app (Node adapter) serves pages and API routes. Server code is layered `handlers -> services -> store`: handlers do HTTP only, services hold business rules, the store is the only code that touches Postgres (Drizzle).

- **Configuration**: environment variables only, loaded by `src/server/config.ts`. `DATABASE_URL`, `BASE_URL` and `SESSION_SECRET` are required; `check-env.ts` runs before `dev` and `start` and names any missing one.
- **Migrations**: plain SQL in `drizzle/`, applied in name order by `src/server/migrate.ts` and tracked in `schema_migrations`. On Fly they run as the release command.
- **Health**: `GET /health` returns 200, used by the Fly check.
- **Deploy**: `Dockerfile` and `fly.toml` (the only Fly-specific file). One machine always runs (`min_machines_running = 1`).
- **CI**: lint, typecheck, migrate, test, build and e2e on every PR; gitleaks scans for secrets.

## Data model

Single user, so no owner columns. Tables: `method` (V60 and Espresso, seeded), `grinder` (Baratza Encore ESP, seeded) with `grinder_method_hint`, `bag`, `brew` and `brew_pour_step`. Seed rows live in `drizzle/0001_schema.sql` with fixed ids (mirrored in `src/server/store/seed.ts` for the memory store).

Stores (`src/server/store`): `GearStore`, `BagStore`, `BrewStore`, each with a memory implementation (`memory.ts`) and a pg one (`pg.ts`). `stores.contract.ts` is one suite run against both. `services/brews.ts` validates a brew against its method and grinder range (`brew-validation.ts`) and returns field errors. Only one brew per bag and method is `is_best`; the stores clear the flag on the others in the same transaction. Bags with brews cannot be deleted ([ADR 0002](decisions/0002-bags-with-brews-are-not-deleted.md)).

The pg store test runs when `DATABASE_URL` points at a migrated, throwaway database (it deletes all brews and bags).

Grinders (`/admin/grinders`, `/admin/grinders/new`, `/admin/grinders/[id]`): `services/grinders.ts` validates (min not above max, step above 0, unique name, known methods) and `handlers/grinders.ts` turns forms into drafts and results. `grinder.updated_at` (set by the app, millisecond precision, migration `0002`) is the optimistic check: the form carries it as `version` and a save from an older copy is refused with a conflict message and saves nothing. A grinder used by a brew cannot be deleted (store returns `has_brews`, foreign key is `on delete restrict`). `describeSetting` gives the brew-facing text ("setting 1–40") and `grindInputAttrs` the min, max and step for the brew form's input. `src/server/runtime.ts` wires the Postgres stores for pages.
