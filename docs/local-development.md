# Local development

Needs Node 26 (`.nvmrc`).

Run the checks before every push: lint, typecheck, test and build. Biome (`biome.json`) is the only linter and formatter.


## Run the app

```sh
cp .env.example .env
docker compose up -d      # Postgres
pnpm install
pnpm db:migrate
pnpm dev                  # http://localhost:4321
```

`pnpm dev` and `pnpm start` stop with a message naming every missing variable (`DATABASE_URL`, `BASE_URL`).

