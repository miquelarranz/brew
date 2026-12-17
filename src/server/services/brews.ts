import type { BagStore } from "../store/bag-store";
import type { BrewStore } from "../store/brew-store";
import type { GearStore } from "../store/gear-store";
import type { Brew, BrewInput } from "../store/types";
import { type FieldErrors, validateBrew } from "./brew-validation";

export type BrewResult =
  | { ok: true; brew: Brew }
  | { ok: false; errors: FieldErrors }
  | { ok: false; conflict: true }
  | { ok: false; notFound: true };

/** Water per dose, or yield per dose, as "1:16.7". Empty when either number is unusable. */
export function ratioLabel(doseG: number, outG: number | null): string {
  if (outG === null || !(doseG > 0) || !Number.isFinite(outG) || !(outG > 0)) return "";
  return `1:${(outG / doseG).toFixed(1)}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
      if (!UUID.test(input.bagId)) return { ok: false, notFound: true };
      const errors = await check(input);
      if (errors) return { ok: false, errors };
      return { ok: true, brew: await stores.brews.create(input) };
    },
    /** `openedAt` is the brew's `updatedAt` when the form was opened. */
    async update(id: string, input: BrewInput, openedAt: Date): Promise<BrewResult> {
      if (!UUID.test(id) || !(await stores.brews.get(id))) return { ok: false, notFound: true };
      const errors = await check(input);
      if (errors) return { ok: false, errors };
      const saved = await stores.brews.update(id, input, openedAt);
      if (saved === "stale") return { ok: false, conflict: true };
      if (saved === "not_found") return { ok: false, notFound: true };
      return { ok: true, brew: saved };
    },
    get: async (id: string) => (UUID.test(id) ? stores.brews.get(id) : null),
    bag: async (id: string) => (UUID.test(id) ? stores.bags.get(id) : null),
    methods: () => stores.gear.listMethods(),
    grinders: () => stores.gear.listGrinders(),
    /** The newest brew of this bag and method, the source for "brew again". */
    async last(bagId: string, methodId: string): Promise<Brew | null> {
      if (!UUID.test(bagId)) return null;
      return (await stores.brews.list({ bagId })).find((b) => b.methodId === methodId) ?? null;
    },
  };
}
export type BrewService = ReturnType<typeof createBrewService>;
