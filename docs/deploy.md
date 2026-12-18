# Deploy

Brew runs on Fly.io as one app (`brew-coffee`, region `ams`) at `https://brew.miquelarranz.com`. `fly.toml` is the only Fly-specific file. The database is a new database `brew` on the existing Managed Postgres cluster `main` (id `9jknq0347l1o68w3`, plan `dev-256`); do not create a new cluster. The Fly CLI needs `--org personal`.

## How a deploy happens

A merge to `main` runs the `deploy` job in `.github/workflows/ci.yml`. It has `needs: check`, so it runs only after lint, typecheck, migrate, tests, build and e2e pass, and never on pull requests. It runs `flyctl deploy --remote-only`.

`fly.toml` sets a release command (`src/server/migrate.ts`). It runs in a temporary Machine before the new version replaces the old one. If the migration fails, the deploy aborts and the old version keeps serving. The new Machine must also pass `GET /health` before it takes traffic.

## One-time setup (owner, by hand)

`scripts/deploy-wizard.sh` walks through these steps and is safe to re-run. By hand, in this order:

1. **Check room on `main`.** The cluster is a small plan and already hosts the databases of books-repository and week-api. Confirm a third database fits (`fly mpg list --org personal`, and the plan's limits on fly.io).
2. **Create the database and role.** On cluster `main`, create database `brew` and role `brew` with a strong password. Make `brew` the owner of `brew` only. Do not grant it anything on the other databases (see "Isolation check").
3. **Create the app.** `fly apps create brew-coffee --org personal`. The app name is `brew-coffee` (`brew` was taken); it must match `app` in `fly.toml`.
4. **Set the secrets.** Never put them in the repo or `fly.toml`.
   ```sh
   fly secrets set -a brew-coffee \
     DATABASE_URL='postgres://brew:<password>@<main host>:5432/brew' \
     SESSION_SECRET="$(openssl rand -hex 32)" \
     BASE_URL=https://brew.miquelarranz.com \
     ADMIN_USERNAME=<username> \
     ADMIN_PASSWORD_HASH="$(printf '%s' "$PASSWORD" | pnpm admin:hash)"
   ```
   Set only the hash, never the password (see [authentication.md](authentication.md)). A missing variable makes the app exit at startup naming it (`fly logs`), and the deploy fails its health check.
5. **First deploy.** `fly deploy`. It also allocates the IP addresses (`fly ips list`).
6. **Domain.** `fly certs add brew.miquelarranz.com -a brew-coffee`, then add the one DNS record it prints (CNAME, or A/AAAA) for `brew` at the DNS provider of `miquelarranz.com`. Add only that record; the Netlify site is untouched. The domain is live only when `fly certs check brew.miquelarranz.com -a brew-coffee` reports the certificate as issued; the wizard checks DNS and the certificate for you.
7. **CI token.** `fly tokens create deploy -a brew-coffee`, and save it as the GitHub repository secret `FLY_API_TOKEN`.

## Acceptance checks

- `curl -i https://brew.miquelarranz.com/health` returns 200.
- `curl -i http://brew.miquelarranz.com/health` redirects to `https://` (`force_https` in `fly.toml`).
- A deliberately failing migration (try it on a throwaway branch with `fly deploy`) aborts the deploy, and `/health` keeps returning 200 from the old version.
- Isolation check: connected as `brew`, connecting to the `books-repository` or `week-api` databases is refused, or their tables cannot be read.
- `git grep` finds no secret in the repo, and `fly.toml` holds only `PORT` and `HOST`.

## Rollback

A failed migration or health check leaves the running version up. After a bad release: `fly releases -a brew-coffee --image`, then `fly deploy --image <last good image>`. Migrations are not rolled back; write a forward migration if the schema must change.

## Backups

See [backups.md](backups.md). Fly's daily backups are the only copy.
