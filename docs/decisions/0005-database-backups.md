# 0005: Database backups

Status: accepted

brew relies on Fly's own backups. They are the only copy of the database: there are no off-Fly backups.

Considered: encrypted off-Fly backups to R2. Not chosen for now to keep the setup small.

Consequence: losing the Fly account or cluster loses the data and its backups. To add off-Fly backups later, set `backups: true` in `.copier-answers.yml` and run `copier update`, then follow the generated `docs/backups.md`.
