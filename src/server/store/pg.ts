import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { bags, brewPourSteps, brews, grinderMethodHints, grinders, methods } from "../db/schema";
import { newId } from "../ids";
import type { BagStore } from "./bag-store";
import type { BrewStore } from "./brew-store";
import type { GearStore } from "./gear-store";
import type { Bag, Brew, BrewInput, Grinder, Method } from "./types";

type Db = PostgresJsDatabase;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

function toBag(r: typeof bags.$inferSelect): Bag {
  return { ...r };
}

function toBrew(r: typeof brews.$inferSelect, steps: (typeof brewPourSteps.$inferSelect)[]): Brew {
  const { id, bagId, grinderId, methodId, ...rest } = r;
  return {
    id,
    bagId,
    grinderId,
    methodId,
    grindSetting: rest.grindSetting,
    doseG: rest.doseG,
    waterG: rest.waterG,
    yieldG: rest.yieldG,
    waterTempC: rest.waterTempC,
    totalTimeS: rest.totalTimeS,
    pourSteps: [...steps]
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ startS: s.startS, targetTotalG: s.targetTotalG, note: s.note })),
    rating: rest.rating,
    tastingNotes: rest.tastingNotes,
    nextTime: rest.nextTime,
    isBest: rest.isBest,
    brewedAt: rest.brewedAt,
    puckPrep: rest.puckPrep,
  };
}

const brewColumns = (input: BrewInput) => ({
  bagId: input.bagId,
  grinderId: input.grinderId,
  methodId: input.methodId,
  grindSetting: input.grindSetting,
  doseG: input.doseG,
  waterG: input.waterG,
  yieldG: input.yieldG,
  waterTempC: input.waterTempC,
  totalTimeS: input.totalTimeS,
  rating: input.rating,
  tastingNotes: input.tastingNotes,
  nextTime: input.nextTime,
  isBest: input.isBest,
  brewedAt: input.brewedAt,
  puckPrep: input.puckPrep,
});

export function createPgGearStore(db: Db): GearStore {
  async function withHints(rows: (typeof grinders.$inferSelect)[]): Promise<Grinder[]> {
    if (rows.length === 0) return [];
    const hints = await db
      .select()
      .from(grinderMethodHints)
      .where(
        inArray(
          grinderMethodHints.grinderId,
          rows.map((r) => r.id),
        ),
      )
      .orderBy(asc(grinderMethodHints.rangeNote));
    return rows.map((r) => ({
      ...r,
      hints: hints
        .filter((h) => h.grinderId === r.id)
        .map((h) => ({ methodId: h.methodId, rangeNote: h.rangeNote })),
    }));
  }
  return {
    async listGrinders() {
      return withHints(await db.select().from(grinders).orderBy(asc(grinders.name)));
    },
    async getGrinder(id) {
      return (
        (await withHints(await db.select().from(grinders).where(eq(grinders.id, id))))[0] ?? null
      );
    },
    async listMethods(): Promise<Method[]> {
      return db.select().from(methods).orderBy(asc(methods.name));
    },
    async getMethod(id) {
      return (await db.select().from(methods).where(eq(methods.id, id)))[0] ?? null;
    },
  };
}

export function createPgBagStore(db: Db): BagStore {
  return {
    async create(input) {
      const [row] = await db
        .insert(bags)
        .values({ ...input, id: newId() })
        .returning();
      return toBag(row as typeof bags.$inferSelect);
    },
    async get(id) {
      const row = (await db.select().from(bags).where(eq(bags.id, id)))[0];
      return row ? toBag(row) : null;
    },
    async list() {
      // The id is a time-ordered UUIDv7, so it breaks created_at ties.
      return (await db.select().from(bags).orderBy(desc(bags.createdAt), desc(bags.id))).map(toBag);
    },
    async update(id, input) {
      const [row] = await db.update(bags).set(input).where(eq(bags.id, id)).returning();
      return row ? toBag(row) : null;
    },
    async delete(id) {
      return db.transaction(async (tx) => {
        const exists = await tx.select({ id: bags.id }).from(bags).where(eq(bags.id, id));
        if (exists.length === 0) return "not_found";
        const used = await tx
          .select({ id: brews.id })
          .from(brews)
          .where(eq(brews.bagId, id))
          .limit(1);
        if (used.length > 0) return "has_brews";
        await tx.delete(bags).where(eq(bags.id, id));
        return "deleted";
      });
    },
  };
}

export function createPgBrewStore(db: Db): BrewStore {
  async function writeSteps(tx: Tx, brewId: string, input: BrewInput) {
    await tx.delete(brewPourSteps).where(eq(brewPourSteps.brewId, brewId));
    if (input.pourSteps.length === 0) return;
    await tx
      .insert(brewPourSteps)
      .values(input.pourSteps.map((s, position) => ({ ...s, brewId, position })));
  }

  async function clearBest(tx: Tx, id: string, input: BrewInput) {
    if (!input.isBest) return;
    await tx
      .update(brews)
      .set({ isBest: false })
      .where(
        and(eq(brews.bagId, input.bagId), eq(brews.methodId, input.methodId), ne(brews.id, id)),
      );
  }

  async function load(rows: (typeof brews.$inferSelect)[]): Promise<Brew[]> {
    if (rows.length === 0) return [];
    const steps = await db
      .select()
      .from(brewPourSteps)
      .where(
        inArray(
          brewPourSteps.brewId,
          rows.map((r) => r.id),
        ),
      );
    return rows.map((r) =>
      toBrew(
        r,
        steps.filter((s) => s.brewId === r.id),
      ),
    );
  }

  return {
    async create(input) {
      const id = newId();
      await db.transaction(async (tx) => {
        await clearBest(tx, id, input);
        await tx.insert(brews).values({ ...brewColumns(input), id });
        await writeSteps(tx, id, input);
      });
      return { id, ...input, pourSteps: input.pourSteps.map((s) => ({ ...s })) };
    },
    async get(id) {
      return (await load(await db.select().from(brews).where(eq(brews.id, id))))[0] ?? null;
    },
    async list(filter) {
      return load(
        await db
          .select()
          .from(brews)
          .where(filter?.bagId ? eq(brews.bagId, filter.bagId) : undefined)
          .orderBy(desc(brews.brewedAt), desc(brews.id)),
      );
    },
    async update(id, input) {
      const found = await db.transaction(async (tx) => {
        const rows = await tx
          .update(brews)
          .set(brewColumns(input))
          .where(eq(brews.id, id))
          .returning({ id: brews.id });
        if (rows.length === 0) return false;
        await clearBest(tx, id, input);
        await writeSteps(tx, id, input);
        return true;
      });
      return found ? { id, ...input } : null;
    },
    async delete(id) {
      const rows = await db.delete(brews).where(eq(brews.id, id)).returning({ id: brews.id });
      return rows.length > 0;
    },
  };
}
