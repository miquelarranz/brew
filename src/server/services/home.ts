import type { BagStore } from "../store/bag-store";
import type { BrewStore } from "../store/brew-store";
import type { GearStore } from "../store/gear-store";
import type { Bag, Brew, Grinder, Method } from "../store/types";

export type Recipe = {
  method: Method;
  brew: Brew;
  grinder: Grinder;
  /** "best" when the brew carries the best mark, else "latest". */
  label: "best" | "latest";
};

export type HomeView = { bag: Bag | null; openBags: Bag[]; recipes: Recipe[]; recent: Brew[] };

/** The best brew of a method, or its latest when none is marked. `brews` is newest first. */
export function pickRecipe(
  brews: Brew[],
  methodId: string,
): { brew: Brew; label: Recipe["label"] } | null {
  const own = brews.filter((b) => b.methodId === methodId);
  const best = own.find((b) => b.isBest);
  if (best) return { brew: best, label: "best" };
  const latest = own[0];
  return latest ? { brew: latest, label: "latest" } : null;
}

/** Business rules for the home screen. No HTTP or SQL. */
export function createHomeService(stores: { gear: GearStore; bags: BagStore; brews: BrewStore }) {
  return {
    /** `wantedBagId` picks an open bag; anything else falls back to the most recently used one. */
    async view(wantedBagId: string | null): Promise<HomeView> {
      const open = (await stores.bags.list()).filter((b) => b.status === "open");
      if (open.length === 0) return { bag: null, openBags: [], recipes: [], recent: [] };
      const all = await stores.brews.list();
      const lastUsed = (bagId: string) =>
        all.find((b) => b.bagId === bagId)?.brewedAt.getTime() ?? 0;
      const ranked = [...open].sort((a, b) => lastUsed(b.id) - lastUsed(a.id));
      const bag = open.find((b) => b.id === wantedBagId) ?? ranked[0];
      if (!bag) return { bag: null, openBags: [], recipes: [], recent: [] };
      const brews = all.filter((b) => b.bagId === bag.id);
      const [methods, grinders] = await Promise.all([
        stores.gear.listMethods(),
        stores.gear.listGrinders(),
      ]);
      const recipes: Recipe[] = [];
      for (const method of methods) {
        const picked = pickRecipe(brews, method.id);
        const grinder = picked && grinders.find((g) => g.id === picked.brew.grinderId);
        if (picked && grinder) recipes.push({ method, grinder, ...picked });
      }
      return { bag, openBags: ranked, recipes, recent: brews.slice(0, 5) };
    },
  };
}
export type HomeService = ReturnType<typeof createHomeService>;
