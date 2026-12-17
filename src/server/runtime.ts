import { loadConfig } from "./config";
import { createDb } from "./db/client";
import { type BagHandlers, createBagHandlers } from "./handlers/bags";
import { type BrewHandlers, createBrewHandlers } from "./handlers/brews";
import { createGrinderHandlers } from "./handlers/grinders";
import { createBagService } from "./services/bags";
import { createBrewService } from "./services/brews";
import { createGrinderService } from "./services/grinders";
import { createPgBagStore, createPgBrewStore, createPgGearStore } from "./store/pg";

/** Wires the database, stores, services and handlers once per process. */
function createRuntime() {
  const { db } = createDb(loadConfig().databaseUrl);
  const gear = createPgGearStore(db);
  const stores = { gear, bags: createPgBagStore(db), brews: createPgBrewStore(db) };
  return {
    stores,
    grinders: createGrinderHandlers(createGrinderService(stores)),
    bags: createBagHandlers(createBagService(stores)),
    brews: createBrewHandlers(createBrewService(stores)),
  };
}

let runtime: ReturnType<typeof createRuntime> | undefined;
export function appRuntime() {
  runtime ??= createRuntime();
  return runtime;
}

export function bags(): BagHandlers {
  return appRuntime().bags;
}

export function brews(): BrewHandlers {
  return appRuntime().brews;
}
