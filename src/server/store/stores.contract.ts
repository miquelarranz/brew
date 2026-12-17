import { beforeEach, describe, expect, it } from "vitest";
import type { BagStore } from "./bag-store";
import type { BrewStore } from "./brew-store";
import type { GearStore } from "./gear-store";
import { ENCORE_ESP_ID, ESPRESSO_ID, V60_ID } from "./seed";
import type { BagInput, BrewInput, GrinderInput } from "./types";

export type Stores = { gear: GearStore; bags: BagStore; brews: BrewStore };

export const bagInput = (over: Partial<BagInput> = {}): BagInput => ({
  roaster: "Nomad",
  name: "Ethiopia Guji",
  origin: "Ethiopia",
  process: "Washed",
  variety: "Heirloom",
  roastDate: "2026-12-01",
  status: "open",
  notes: "",
  ...over,
});

export const grinderInput = (over: Partial<GrinderInput> = {}): GrinderInput => ({
  name: "Comandante C40",
  settingMin: 0,
  settingMax: 30,
  settingStep: 1,
  settingLabel: "clicks",
  notes: "",
  hints: [{ methodId: V60_ID, rangeNote: "20–26" }],
  ...over,
});

export const brewInput = (bagId: string, over: Partial<BrewInput> = {}): BrewInput => ({
  bagId,
  grinderId: ENCORE_ESP_ID,
  methodId: V60_ID,
  grindSetting: 20,
  doseG: 15,
  waterG: 250,
  yieldG: null,
  waterTempC: 94,
  totalTimeS: 180,
  pourSteps: [],
  rating: null,
  tastingNotes: "",
  nextTime: "",
  isBest: false,
  brewedAt: new Date("2026-12-10T08:00:00Z"),
  puckPrep: "",
  ...over,
});

/** Behaviour every store implementation must have; run against the memory and the Postgres stores. */
export function storesContract(name: string, setup: () => Promise<Stores>) {
  describe(`${name} stores contract`, () => {
    let s: Stores;
    beforeEach(async () => {
      s = await setup();
    });

    it("serves the seeded grinder with its hints and both methods", async () => {
      const grinders = await s.gear.listGrinders();
      const encore = grinders.find((g) => g.id === ENCORE_ESP_ID);
      expect(encore).toMatchObject({
        name: "Baratza Encore ESP",
        settingMin: 1,
        settingMax: 40,
        settingStep: 1,
      });
      expect(encore?.hints).toContainEqual({ methodId: ESPRESSO_ID, rangeNote: "5–10" });
      expect(encore?.hints).toContainEqual({ methodId: V60_ID, rangeNote: "18–25" });
      expect((await s.gear.getGrinder(ENCORE_ESP_ID))?.name).toBe("Baratza Encore ESP");
      const methods = await s.gear.listMethods();
      expect(methods.map((m) => m.kind).sort()).toEqual(["espresso", "pour_over"]);
      expect((await s.gear.getMethod(V60_ID))?.name).toBe("V60");
      expect(await s.gear.getMethod("00000000-0000-4000-8000-0000000000ff")).toBeNull();
      expect(await s.gear.getGrinder("00000000-0000-4000-8000-0000000000ff")).toBeNull();
    });

    it("creates, edits and lists grinders", async () => {
      const created = await s.gear.createGrinder(grinderInput());
      expect(await s.gear.getGrinder(created.id)).toEqual(created);
      expect((await s.gear.listGrinders()).map((g) => g.name)).toEqual([
        "Baratza Encore ESP",
        "Comandante C40",
      ]);
      const saved = await s.gear.updateGrinder(
        created.id,
        grinderInput({ name: "Comandante C40 MK4", hints: [] }),
        created.updatedAt,
      );
      expect(saved).toMatchObject({ name: "Comandante C40 MK4", hints: [] });
      expect(saved).not.toBe("stale");
      if (typeof saved === "string") throw new Error(saved);
      expect(saved.updatedAt.getTime()).toBeGreaterThan(created.updatedAt.getTime());
      expect((await s.gear.getGrinder(created.id))?.hints).toEqual([]);
    });

    it("refuses a grinder save from an outdated copy and saves nothing", async () => {
      const created = await s.gear.createGrinder(grinderInput());
      await s.gear.updateGrinder(created.id, grinderInput({ notes: "first" }), created.updatedAt);
      const result = await s.gear.updateGrinder(
        created.id,
        grinderInput({ notes: "second" }),
        created.updatedAt,
      );
      expect(result).toBe("stale");
      expect((await s.gear.getGrinder(created.id))?.notes).toBe("first");
      expect(
        await s.gear.updateGrinder(
          "00000000-0000-4000-8000-0000000000ff",
          grinderInput(),
          created.updatedAt,
        ),
      ).toBe("not_found");
    });

    it("deletes a grinder only while no brew uses it", async () => {
      const spare = await s.gear.createGrinder(grinderInput());
      expect(await s.gear.deleteGrinder(spare.id)).toBe("deleted");
      expect(await s.gear.getGrinder(spare.id)).toBeNull();
      expect(await s.gear.deleteGrinder(spare.id)).toBe("not_found");
      const bag = await s.bags.create(bagInput());
      await s.brews.create(brewInput(bag.id));
      expect(await s.gear.deleteGrinder(ENCORE_ESP_ID)).toBe("has_brews");
      expect(await s.gear.getGrinder(ENCORE_ESP_ID)).not.toBeNull();
    });

    it("creates, reads, updates and lists bags", async () => {
      const a = await s.bags.create(bagInput());
      const b = await s.bags.create(bagInput({ name: "Kenya", roastDate: null }));
      expect(await s.bags.get(a.id)).toMatchObject({
        name: "Ethiopia Guji",
        roastDate: "2026-12-01",
      });
      expect((await s.bags.list()).map((x) => x.id)).toEqual([b.id, a.id]);
      const updated = await s.bags.update(a.id, bagInput({ status: "finished" }));
      expect(updated?.status).toBe("finished");
      expect(await s.bags.update("00000000-0000-4000-8000-0000000000ff", bagInput())).toBeNull();
      expect(await s.bags.get("00000000-0000-4000-8000-0000000000ff")).toBeNull();
    });

    it("deletes a bag without brews and refuses one with brews", async () => {
      const empty = await s.bags.create(bagInput());
      expect(await s.bags.delete(empty.id)).toBe("deleted");
      expect(await s.bags.delete(empty.id)).toBe("not_found");
      const used = await s.bags.create(bagInput());
      const brew = await s.brews.create(brewInput(used.id));
      expect(await s.bags.delete(used.id)).toBe("has_brews");
      expect(await s.bags.get(used.id)).not.toBeNull();
      await s.brews.delete(brew.id);
      expect(await s.bags.delete(used.id)).toBe("deleted");
    });

    it("stores a brew with ordered pour steps and returns it unchanged", async () => {
      const bag = await s.bags.create(bagInput());
      const input = brewInput(bag.id, {
        rating: 4,
        tastingNotes: "Bright",
        nextTime: "Grind finer",
        pourSteps: [
          { startS: 0, targetTotalG: 50, note: "bloom" },
          { startS: 45, targetTotalG: 150, note: "" },
          { startS: 90, targetTotalG: 250, note: "slow" },
        ],
      });
      const created = await s.brews.create(input);
      expect(created).toEqual({ id: created.id, ...input, updatedAt: created.updatedAt });
      expect(await s.brews.get(created.id)).toEqual(created);
      expect(await s.brews.get("00000000-0000-4000-8000-0000000000ff")).toBeNull();
    });

    it("stores an espresso brew with yield and puck prep", async () => {
      const bag = await s.bags.create(bagInput());
      const input = brewInput(bag.id, {
        methodId: ESPRESSO_ID,
        grindSetting: 7,
        waterG: null,
        yieldG: 36,
        puckPrep: "WDT, tamp",
      });
      const created = await s.brews.create(input);
      expect(await s.brews.get(created.id)).toEqual(created);
    });

    it("lists brews newest first and filters by bag", async () => {
      const a = await s.bags.create(bagInput());
      const b = await s.bags.create(bagInput({ name: "Kenya" }));
      const old = await s.brews.create(
        brewInput(a.id, { brewedAt: new Date("2026-12-01T08:00:00Z") }),
      );
      const recent = await s.brews.create(
        brewInput(a.id, { brewedAt: new Date("2026-12-05T08:00:00Z") }),
      );
      const other = await s.brews.create(brewInput(b.id));
      expect((await s.brews.list({ bagId: a.id })).map((x) => x.id)).toEqual([recent.id, old.id]);
      expect((await s.brews.list()).map((x) => x.id)).toEqual([other.id, recent.id, old.id]);
    });

    it("updates a brew, replacing its pour steps", async () => {
      const bag = await s.bags.create(bagInput());
      const created = await s.brews.create(
        brewInput(bag.id, { pourSteps: [{ startS: 0, targetTotalG: 50, note: "bloom" }] }),
      );
      const next = brewInput(bag.id, {
        rating: 5,
        pourSteps: [{ startS: 0, targetTotalG: 60, note: "" }],
      });
      const saved = await s.brews.update(created.id, next, created.updatedAt);
      expect(saved).toMatchObject({ id: created.id, ...next });
      expect(saved).not.toBe("stale");
      expect(await s.brews.get(created.id)).toEqual(saved);
      expect(
        await s.brews.update("00000000-0000-4000-8000-0000000000ff", next, created.updatedAt),
      ).toBe("not_found");
      expect(await s.brews.delete(created.id)).toBe(true);
      expect(await s.brews.delete(created.id)).toBe(false);
    });

    it("refuses an update from a stale copy and keeps the stored brew", async () => {
      const bag = await s.bags.create(bagInput());
      const created = await s.brews.create(brewInput(bag.id, { rating: 3 }));
      const first = await s.brews.update(
        created.id,
        brewInput(bag.id, { rating: 4 }),
        created.updatedAt,
      );
      if (typeof first === "string") throw new Error("expected a saved brew");
      expect(first.updatedAt.getTime()).toBeGreaterThan(created.updatedAt.getTime());
      const stale = await s.brews.update(
        created.id,
        brewInput(bag.id, { rating: 5 }),
        created.updatedAt,
      );
      expect(stale).toBe("stale");
      expect((await s.brews.get(created.id))?.rating).toBe(4);
    });

    it("clears is_best on other brews of the same bag and method only", async () => {
      const bag = await s.bags.create(bagInput());
      const otherBag = await s.bags.create(bagInput({ name: "Kenya" }));
      const first = await s.brews.create(brewInput(bag.id, { isBest: true }));
      const otherMethod = await s.brews.create(
        brewInput(bag.id, { methodId: ESPRESSO_ID, waterG: null, yieldG: 36, isBest: true }),
      );
      const otherBagBrew = await s.brews.create(brewInput(otherBag.id, { isBest: true }));
      const second = await s.brews.create(brewInput(bag.id, { isBest: true }));
      expect((await s.brews.get(first.id))?.isBest).toBe(false);
      expect((await s.brews.get(second.id))?.isBest).toBe(true);
      expect((await s.brews.get(otherMethod.id))?.isBest).toBe(true);
      expect((await s.brews.get(otherBagBrew.id))?.isBest).toBe(true);
      const plain = await s.brews.create(brewInput(bag.id));
      await s.brews.update(plain.id, brewInput(bag.id, { isBest: true }), plain.updatedAt);
      expect((await s.brews.get(second.id))?.isBest).toBe(false);
      expect((await s.brews.get(plain.id))?.isBest).toBe(true);
    });
  });
}
