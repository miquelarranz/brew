import { describe, expect, it } from "vitest";
import { createMemoryStores } from "../store/memory";
import { ESPRESSO_ID, V60_ID } from "../store/seed";
import { bagInput, brewInput } from "../store/stores.contract";
import { createHomeService } from "./home";

const setup = () => {
  const stores = createMemoryStores();
  return { ...stores, service: createHomeService(stores) };
};
const day = (d: number) => new Date(`2026-12-${String(d).padStart(2, "0")}T08:00:00Z`);

describe("home service", () => {
  it("has no bag when none is open", async () => {
    const { service, bags } = setup();
    expect(await service.view(null)).toEqual({ bag: null, openBags: [], recipes: [], recent: [] });
    await bags.create(bagInput({ status: "finished" }));
    expect((await service.view(null)).bag).toBeNull();
  });

  it("shows a bag without brews and no recipes", async () => {
    const { service, bags } = setup();
    const bag = await bags.create(bagInput());
    const v = await service.view(null);
    expect(v.bag?.id).toBe(bag.id);
    expect(v.recipes).toEqual([]);
  });

  it("picks the best brew per method, else the latest, labelled", async () => {
    const { service, bags, brews } = setup();
    const bag = await bags.create(bagInput());
    await brews.create(brewInput(bag.id, { brewedAt: day(1), isBest: true, grindSetting: 10 }));
    await brews.create(brewInput(bag.id, { brewedAt: day(5), grindSetting: 12 }));
    await brews.create(
      brewInput(bag.id, {
        brewedAt: day(2),
        methodId: ESPRESSO_ID,
        waterG: null,
        yieldG: 36,
        grindSetting: 7,
      }),
    );
    await brews.create(
      brewInput(bag.id, {
        brewedAt: day(4),
        methodId: ESPRESSO_ID,
        waterG: null,
        yieldG: 38,
        grindSetting: 8,
      }),
    );
    const v = await service.view(null);
    const v60 = v.recipes.find((r) => r.method.id === V60_ID);
    const esp = v.recipes.find((r) => r.method.id === ESPRESSO_ID);
    expect(v60).toMatchObject({ label: "best", brew: { grindSetting: 10 } });
    expect(esp).toMatchObject({ label: "latest", brew: { grindSetting: 8 } });
    expect(v60?.grinder.name).toBeTruthy();
  });

  it("limits recent to 5, newest first", async () => {
    const { service, bags, brews } = setup();
    const bag = await bags.create(bagInput());
    for (let d = 1; d <= 7; d++) await brews.create(brewInput(bag.id, { brewedAt: day(d) }));
    const v = await service.view(null);
    expect(v.recent).toHaveLength(5);
    expect(v.recent[0]?.brewedAt).toEqual(day(7));
  });

  it("defaults to the open bag used most recently and can switch", async () => {
    const { service, bags, brews } = setup();
    const a = await bags.create(bagInput({ name: "A" }));
    const b = await bags.create(bagInput({ name: "B" }));
    await brews.create(brewInput(a.id, { brewedAt: day(9) }));
    await brews.create(brewInput(b.id, { brewedAt: day(3) }));
    const v = await service.view(null);
    expect(v.bag?.id).toBe(a.id);
    expect(v.openBags).toHaveLength(2);
    expect((await service.view(b.id)).bag?.id).toBe(b.id);
  });

  it("ignores an unknown, malformed or finished bag id", async () => {
    const { service, bags } = setup();
    const a = await bags.create(bagInput());
    const done = await bags.create(bagInput({ status: "finished" }));
    expect((await service.view("nope")).bag?.id).toBe(a.id);
    expect((await service.view(done.id)).bag?.id).toBe(a.id);
  });
});
