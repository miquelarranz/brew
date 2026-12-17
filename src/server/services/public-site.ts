import type { BagStore } from "../store/bag-store";
import type { BrewStore } from "../store/brew-store";
import type { GearStore } from "../store/gear-store";
import type { Bag, Brew, PourStep } from "../store/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What the public may see of a bag. */
export type PublicBag = {
  id: string;
  roaster: string;
  name: string;
  origin: string;
  process: string;
  variety: string;
  roastDate: string | null;
  status: Bag["status"];
  notes: string;
};

/**
 * A best brew as a recipe. Ratings, puck prep and next-time notes are private (MIQ-152) and are
 * deliberately not part of this type, so no page can render them.
 */
export type PublicRecipe = {
  brewId: string;
  method: string;
  grinder: string;
  grindSetting: number;
  doseG: number;
  waterG: number | null;
  yieldG: number | null;
  waterTempC: number | null;
  totalTimeS: number | null;
  pourSteps: PourStep[];
  brewedAt: Date;
};

export type PublicTastingNote = { brewId: string; text: string; brewedAt: Date };

export type PublicCoffee = {
  bag: PublicBag;
  recipes: PublicRecipe[];
};

export type PublicCoffeeDetail = PublicCoffee & { tastingNotes: PublicTastingNote[] };

const toPublicBag = (b: Bag): PublicBag => ({
  id: b.id,
  roaster: b.roaster,
  name: b.name,
  origin: b.origin,
  process: b.process,
  variety: b.variety,
  roastDate: b.roastDate,
  status: b.status,
  notes: b.notes,
});

/** Read-only queries for the public site. No HTTP or SQL. */
export function createPublicSiteService(stores: {
  gear: GearStore;
  bags: BagStore;
  brews: BrewStore;
}) {
  async function recipesFor(brews: Brew[]): Promise<PublicRecipe[]> {
    const [methods, grinders] = await Promise.all([
      stores.gear.listMethods(),
      stores.gear.listGrinders(),
    ]);
    return brews
      .filter((b) => b.isBest)
      .map((b) => ({
        brewId: b.id,
        method: methods.find((m) => m.id === b.methodId)?.name ?? "",
        grinder: grinders.find((g) => g.id === b.grinderId)?.name ?? "",
        grindSetting: b.grindSetting,
        doseG: b.doseG,
        waterG: b.waterG,
        yieldG: b.yieldG,
        waterTempC: b.waterTempC,
        totalTimeS: b.totalTimeS,
        pourSteps: b.pourSteps.map((s) => ({ ...s })),
        brewedAt: b.brewedAt,
      }));
  }

  /** Open bags (newest first) and finished bags (past coffees, newest first). */
  async function coffees(): Promise<{ current: PublicBag[]; past: PublicBag[] }> {
    const all = (await stores.bags.list()).map(toPublicBag);
    return {
      current: all.filter((b) => b.status === "open"),
      past: all.filter((b) => b.status !== "open"),
    };
  }

  return {
    coffees,

    /** The newest open bag with its best recipes, or null when no bag is open. */
    async home(): Promise<{ current: PublicCoffee | null; past: PublicBag[] }> {
      const { current, past } = await coffees();
      const bag = current[0];
      if (!bag) return { current: null, past };
      const brews = await stores.brews.list({ bagId: bag.id });
      return { current: { bag, recipes: await recipesFor(brews) }, past };
    },

    async coffee(id: string): Promise<PublicCoffeeDetail | null> {
      const found = UUID.test(id) ? await stores.bags.get(id) : null;
      if (!found) return null;
      const brews = await stores.brews.list({ bagId: id });
      return {
        bag: toPublicBag(found),
        recipes: await recipesFor(brews),
        tastingNotes: brews
          .filter((b) => b.tastingNotes.trim() !== "")
          .map((b) => ({ brewId: b.id, text: b.tastingNotes.trim(), brewedAt: b.brewedAt })),
      };
    },

    async bagIds(): Promise<string[]> {
      return (await stores.bags.list()).map((b) => b.id);
    },
  };
}

export type PublicSiteService = ReturnType<typeof createPublicSiteService>;
