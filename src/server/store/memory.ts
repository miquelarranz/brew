import { newId } from "../ids";
import type { BagStore } from "./bag-store";
import type { BrewStore } from "./brew-store";
import type { GearStore } from "./gear-store";
import { SEED_GRINDERS, SEED_METHODS } from "./seed";
import type { Bag, Brew } from "./types";

const copy = <T>(v: T): T => structuredClone(v);

/** In-memory stores for tests. They share state so a bag delete can see the brews. */
export function createMemoryStores(): { gear: GearStore; bags: BagStore; brews: BrewStore } {
  const bags = new Map<string, Bag>();
  const brews = new Map<string, Brew>();
  let seq = 0;

  const gear: GearStore = {
    async listGrinders() {
      return copy(SEED_GRINDERS);
    },
    async getGrinder(id) {
      return copy(SEED_GRINDERS.find((g) => g.id === id) ?? null);
    },
    async listMethods() {
      return copy(SEED_METHODS);
    },
    async getMethod(id) {
      return copy(SEED_METHODS.find((m) => m.id === id) ?? null);
    },
  };

  const bagStore: BagStore = {
    async create(input) {
      // Strictly increasing creation time keeps "newest first" stable within one millisecond.
      const bag: Bag = { ...copy(input), id: newId(), createdAt: new Date(Date.now() + seq++) };
      bags.set(bag.id, bag);
      return copy(bag);
    },
    async get(id) {
      return copy(bags.get(id) ?? null);
    },
    async list() {
      return copy([...bags.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()));
    },
    async update(id, input) {
      const found = bags.get(id);
      if (!found) return null;
      const next: Bag = { ...copy(input), id, createdAt: found.createdAt };
      bags.set(id, next);
      return copy(next);
    },
    async delete(id) {
      if (!bags.has(id)) return "not_found";
      if ([...brews.values()].some((b) => b.bagId === id)) return "has_brews";
      bags.delete(id);
      return "deleted";
    },
  };

  const order = new Map<string, number>();
  function clearBest(brew: Brew) {
    if (!brew.isBest) return;
    for (const other of brews.values()) {
      if (other.id !== brew.id && other.bagId === brew.bagId && other.methodId === brew.methodId) {
        other.isBest = false;
      }
    }
  }

  const brewStore: BrewStore = {
    async create(input) {
      const brew: Brew = { ...copy(input), id: newId() };
      brews.set(brew.id, brew);
      order.set(brew.id, seq++);
      clearBest(brew);
      return copy(brew);
    },
    async get(id) {
      return copy(brews.get(id) ?? null);
    },
    async list(filter) {
      const rows = [...brews.values()].filter((b) => !filter?.bagId || b.bagId === filter.bagId);
      rows.sort(
        (a, b) =>
          b.brewedAt.getTime() - a.brewedAt.getTime() ||
          (order.get(b.id) ?? 0) - (order.get(a.id) ?? 0),
      );
      return copy(rows);
    },
    async update(id, input) {
      if (!brews.has(id)) return null;
      const next: Brew = { ...copy(input), id };
      brews.set(id, next);
      clearBest(next);
      return copy(next);
    },
    async delete(id) {
      return brews.delete(id);
    },
  };

  return { gear, bags: bagStore, brews: brewStore };
}
