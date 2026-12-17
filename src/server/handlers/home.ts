import { ratioLabel } from "../services/brews";
import { daysOffRoastLabel } from "../services/days-off-roast";
import type { HomeService, Recipe } from "../services/home";
import type { Bag, Brew } from "../store/types";

export type RecipeCardView = Recipe & { ratio: string; againHref: string };

export type HomeScreen = {
  bag: Bag | null;
  openBags: Bag[];
  daysLabel: string;
  recipes: RecipeCardView[];
  recent: Brew[];
  /** The brew form for this bag; empty without a bag. */
  logHref: string;
};

/** HTTP only: turns the home service result into view data. */
export function createHomeHandlers(service: HomeService, now: () => Date = () => new Date()) {
  return {
    async view(bagParam: string | null): Promise<HomeScreen> {
      const v = await service.view(bagParam);
      const bag = v.bag;
      return {
        bag,
        openBags: v.openBags,
        daysLabel: bag ? daysOffRoastLabel(bag.roastDate, now()) : "",
        recipes: v.recipes.map((r) => ({
          ...r,
          ratio: ratioLabel(
            r.brew.doseG,
            r.method.kind === "pour_over" ? r.brew.waterG : r.brew.yieldG,
          ),
          againHref: `/admin/bags/${r.brew.bagId}/brews/new?from=${r.brew.id}`,
        })),
        recent: v.recent,
        logHref: bag ? `/admin/bags/${bag.id}/brews/new` : "",
      };
    },
  };
}
export type HomeHandlers = ReturnType<typeof createHomeHandlers>;
