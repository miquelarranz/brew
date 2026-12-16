import { ne } from "drizzle-orm";
import { afterAll, it } from "vitest";
import { createDb } from "../db/client";
import { bags, brews, grinders } from "../db/schema";
import { createPgBagStore, createPgBrewStore, createPgGearStore } from "./pg";
import { ENCORE_ESP_ID } from "./seed";
import { storesContract } from "./stores.contract";

// Needs the migrated database from docker compose (pnpm db:migrate); skipped without DATABASE_URL.
// It deletes all brews, bags and added grinders: use a throwaway database.
const url = process.env.DATABASE_URL;
if (url) {
  const { db, close } = createDb(url);
  afterAll(close);
  storesContract("pg", async () => {
    await db.delete(brews);
    await db.delete(bags);
    await db.delete(grinders).where(ne(grinders.id, ENCORE_ESP_ID));
    return {
      gear: createPgGearStore(db),
      bags: createPgBagStore(db),
      brews: createPgBrewStore(db),
    };
  });
} else {
  it.skip("pg stores need DATABASE_URL", () => {});
}
