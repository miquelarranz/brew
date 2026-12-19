# Backups

**Fly's daily backups of the `main` Managed Postgres cluster are the only copy of Brew's data.** There is no off-Fly backup (see [ADR 0001](decisions/0001-single-app-postgres-on-fly.md) and [ADR 0005](decisions/0005-database-backups.md)). If the cluster or the Fly account is lost, the data is lost.

This is a deliberate choice for a small personal app. Consequences:

- The backups cover the whole cluster `main`, not just the `brew` database. Restoring means restoring the cluster (or a fork of it) to a point in time, then reading the `brew` database from it.
- Retention and restore options depend on Fly's plan for `main` (`dev-256`). Check the current Fly docs and `fly mpg backup list` / `fly mpg restore` (with `--org personal`) before relying on them.
- Migrations are plain SQL in `drizzle/`, so the schema can be rebuilt, but content (recipes, entries) cannot.

If this stops being acceptable, add a scheduled `pg_dump` to storage outside Fly and update this page and the ADR.
