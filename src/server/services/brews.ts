import type { BagStore } from "../store/bag-store";
import type { BrewStore } from "../store/brew-store";
import type { GearStore } from "../store/gear-store";
import type { Brew, BrewInput } from "../store/types";
import { type FieldErrors, validateBrew } from "./brew-validation";

export type BrewResult =
  { ok: true; brew: Brew } | { ok: false; errors: FieldErrors } | { ok: false; notFound: true };

/** Business rules for brews: validate against method and grinder, then store. No HTTP or SQL. */
export function createBrewService(stores: { gear: GearStore; bags: BagStore; brews: BrewStore }) {
  async function check(input: BrewInput): Promise<FieldErrors | null> {
    const [method, grinder, bag] = await Promise.all([
      stores.gear.getMethod(input.methodId),
      stores.gear.getGrinder(input.grinderId),
      stores.bags.get(input.bagId),
    ]);
    const errors: FieldErrors = method && grinder ? validateBrew(input, method, grinder) : {};
    if (!method) errors.methodId = "Unknown method.";
    if (!grinder) errors.grinderId = "Unknown grinder.";
    if (!bag) errors.bagId = "Unknown bag.";
    return Object.keys(errors).length > 0 ? errors : null;
  }

  return {
    async create(input: BrewInput): Promise<BrewResult> {
      const errors = await check(input);
      if (errors) return { ok: false, errors };
      return { ok: true, brew: await stores.brews.create(input) };
    },
    async update(id: string, input: BrewInput): Promise<BrewResult> {
      if (!(await stores.brews.get(id))) return { ok: false, notFound: true };
      const errors = await check(input);
      if (errors) return { ok: false, errors };
      const brew = await stores.brews.update(id, input);
      return brew ? { ok: true, brew } : { ok: false, notFound: true };
    },
  };
}
