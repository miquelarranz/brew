# Brew

Brew is a personal coffee log. It keeps the bags you buy, the brews you make from them (V60 and espresso) and the recipe that worked best for each coffee. A read-only public site shows what is being drunk now and the best recipes.

| Phone | Phone |
|---|---|
| ![Home on a phone](docs/screenshots/phone-home.png) | ![A coffee on a phone](docs/screenshots/phone-coffee.png) |

![Home on desktop](docs/screenshots/desktop-home.png)

![A coffee on desktop](docs/screenshots/desktop-coffee.png)

Screenshots show the public site with sample bags and brews, in the Warm Editorial look (light only, mobile first).

## Features

- Log bags: roaster, origin, process, variety, roast date, notes, open or finished.
- Log brews against a bag, method and grinder: dose, water or yield, temperature, time, pour steps, rating, tasting notes, "next time" notes.
- Mark one best recipe per bag and method; "brew again" prefills the recipe from an earlier brew.
- Grinder settings checked against each grinder's range, with starting-point hints per method.
- Single-user admin login; everything private stays behind it.
- Public pages (`/`, `/coffees`, `/coffees/[id]`) with `robots.txt` and `sitemap.xml`.

## Quick start

Needs Node 26, pnpm 9 and Docker (for Postgres).

```sh
cp .env.example .env     # set SESSION_SECRET (openssl rand -hex 32)
docker compose up -d     # local Postgres
pnpm install
pnpm db:migrate
pnpm dev                 # http://localhost:4321, health at /health
```

Starting without a required variable stops with a message naming it. Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e`. In development, `/styleguide` shows the components and `/styleguide/admin` the admin layout; production answers 404.

## Layout

`src/pages` (routes), `src/server` (handlers, services, store, auth), `src/components`, `src/layouts` and `src/styles` (UI and design tokens), `drizzle` (SQL migrations), `e2e` (Playwright), `scripts` (admin password hash, deploy wizard), `docs` (documentation).

## Documentation

See the [docs index](docs/README.md): architecture, local development, authentication, deploy, public site, backups, UI verification and PWA.

## Decisions

Technical choices are recorded in [`docs/decisions`](docs/decisions): [single app on Postgres, deployed on Fly](docs/decisions/0001-single-app-postgres-on-fly.md), [bags with brews are not deleted](docs/decisions/0002-bags-with-brews-are-not-deleted.md), [Warm Editorial visual direction](docs/decisions/0003-visual-direction.md), [start from project-template](docs/decisions/0004-start-from-project-template.md), [database backups](docs/decisions/0005-database-backups.md).

## Template

Generated and kept up to date with [project-template](https://github.com/miquelarranz/project-template). Update tooling files with `copier update`; `README.md`, `CLAUDE.md` and `docs/` are yours and never overwritten.
