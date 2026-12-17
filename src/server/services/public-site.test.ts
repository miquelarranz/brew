import { describe, expect, it } from "vitest";
import { createMemoryStores } from "../store/memory";
import { V60_ID } from "../store/seed";
import { bagInput, brewInput } from "../store/stores.contract";
import { createPublicSiteService } from "./public-site";

async function setup() {
  const stores = createMemoryStores();
  return { ...stores, service: createPublicSiteService(stores) };
}

const SECRET = {
  rating: 9,
  puckPrep: "PUCK-SECRET",
  nextTime: "NEXT-SECRET",
  tastingNotes: "Jasmine and peach",
};

describe("public site service", () => {
  it("lists open bags first and finished bags as past coffees", async () => {
    const { bags, service } = await setup();
    await bags.create(bagInput({ name: "Old", status: "finished" }));
    await bags.create(bagInput({ name: "Now", status: "open" }));
    const res = await service.coffees();
    expect(res.current.map((b) => b.name)).toEqual(["Now"]);
    expect(res.past.map((b) => b.name)).toEqual(["Old"]);
  });

  it("shows best recipes and tasting notes but never private fields", async () => {
    const { bags, brews, service } = await setup();
    const bag = await bags.create(bagInput());
    await brews.create(brewInput(bag.id, { ...SECRET, isBest: true }));
    const detail = await service.coffee(bag.id);
    expect(detail?.recipes).toHaveLength(1);
    expect(detail?.tastingNotes[0]?.text).toBe("Jasmine and peach");
    const json = JSON.stringify(detail);
    for (const word of ["PUCK-SECRET", "NEXT-SECRET", "rating", "puckPrep", "nextTime"]) {
      expect(json).not.toContain(word);
    }
  });

  it("shows a bag with no brews without a recipe", async () => {
    const { bags, service } = await setup();
    const bag = await bags.create(bagInput());
    const detail = await service.coffee(bag.id);
    expect(detail).toMatchObject({ recipes: [], tastingNotes: [] });
  });

  it("only shows brews flagged best as recipes, one per method", async () => {
    const { bags, brews, service } = await setup();
    const bag = await bags.create(bagInput());
    await brews.create(brewInput(bag.id, { methodId: V60_ID, isBest: true }));
    await brews.create(brewInput(bag.id, { methodId: V60_ID }));
    const detail = await service.coffee(bag.id);
    expect(detail?.recipes.map((r) => r.method)).toEqual(["V60"]);
  });

  it("returns null for unknown and malformed ids", async () => {
    const { service } = await setup();
    expect(await service.coffee("nope")).toBeNull();
    expect(await service.coffee("00000000-0000-4000-8000-0000000000ff")).toBeNull();
  });

  it("home shows the newest open bag with its recipes", async () => {
    const { bags, brews, service } = await setup();
    expect((await service.home()).current).toBeNull();
    const bag = await bags.create(bagInput({ name: "Now" }));
    await brews.create(brewInput(bag.id, { isBest: true }));
    const home = await service.home();
    expect(home.current?.bag.name).toBe("Now");
    expect(home.current?.recipes).toHaveLength(1);
  });
});
