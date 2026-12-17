import { describe, expect, it } from "vitest";
import { createHomeService } from "../services/home";
import { createMemoryStores } from "../store/memory";
import { bagInput, brewInput } from "../store/stores.contract";
import { createHomeHandlers } from "./home";

const NOW = new Date("2026-12-11T12:00:00Z");

describe("home handlers", () => {
  it("adds days off roast, ratio and the brew-again link", async () => {
    const stores = createMemoryStores();
    const bag = await stores.bags.create(bagInput({ roastDate: "2026-12-01" }));
    const brew = await stores.brews.create(brewInput(bag.id, { isBest: true }));
    const home = await createHomeHandlers(createHomeService(stores), () => NOW).view(null);
    expect(home.daysLabel).toBe("10 days off roast");
    expect(home.recipes[0]).toMatchObject({
      ratio: "1:16.7",
      againHref: `/admin/bags/${bag.id}/brews/new?from=${brew.id}`,
      label: "best",
    });
    expect(home.logHref).toBe(`/admin/bags/${bag.id}/brews/new`);
  });

  it("is empty without an open bag", async () => {
    const stores = createMemoryStores();
    const home = await createHomeHandlers(createHomeService(stores), () => NOW).view(null);
    expect(home.bag).toBeNull();
    expect(home.recipes).toEqual([]);
  });
});
