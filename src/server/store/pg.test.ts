import { afterAll, it } from "vitest";
import { createDb } from "../db/client";
import { bags, brews } from "../db/schema";
import { createPgBagStore, createPgBrewStore, createPgGearStore } from "./pg";
import { storesContract } from "./stores.contract";

// Needs the migrated database from docker compose (pnpm db:migrate); skipped without DATABASE_URL.
// It deletes all brews and bags: use a throwaway database.
const url = process.env.DATABASE_URL;
if (url) {
  const { db, close } = createDb(url);
  afterAll(close);
  storesContract("pg", async () => {
    await db.delete(brews);
    await db.delete(bags);
    return {
      gear: createPgGearStore(db),
      bags: createPgBagStore(db),
      brews: createPgBrewStore(db),
    };
  });
} else {
  it.skip("pg stores need DATABASE_URL", () => {});
}
