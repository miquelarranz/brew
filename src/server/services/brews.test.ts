import { describe, expect, it } from "vitest";
import { createMemoryStores } from "../store/memory";
import { bagInput, brewInput } from "../store/stores.contract";
import { createBrewService } from "./brews";

async function setup() {
  const stores = createMemoryStores();
  const bag = await stores.bags.create(bagInput());
  return { ...stores, service: createBrewService(stores), bag };
}

describe("brew service", () => {
  it("creates a valid brew", async () => {
    const { service, bag, brews } = await setup();
    const result = await service.create(brewInput(bag.id));
    expect(result.ok).toBe(true);
    expect(await brews.list()).toHaveLength(1);
  });

  it("returns field errors and stores nothing for an out-of-range setting", async () => {
    const { service, bag, brews } = await setup();
    const result = await service.create(brewInput(bag.id, { grindSetting: 99 }));
    expect(result).toMatchObject({ ok: false, errors: { grindSetting: expect.any(String) } });
    expect(await brews.list()).toHaveLength(0);
  });

  it("returns field errors for a V60 without water", async () => {
    const { service, bag } = await setup();
    const result = await service.create(brewInput(bag.id, { waterG: null }));
    expect(result).toMatchObject({ ok: false, errors: { waterG: expect.any(String) } });
  });

  it("reports unknown bag, grinder and method as field errors", async () => {
    const { service } = await setup();
    const missing = "00000000-0000-4000-8000-0000000000ff";
    const result = await service.create(
      brewInput(missing, { grinderId: missing, methodId: missing }),
    );
    expect(result).toMatchObject({
      ok: false,
      errors: {
        bagId: expect.any(String),
        grinderId: expect.any(String),
        methodId: expect.any(String),
      },
    });
  });

  it("marking a brew best clears the others of the same bag and method", async () => {
    const { service, bag, brews } = await setup();
    const a = await service.create(brewInput(bag.id, { isBest: true }));
    const b = await service.create(brewInput(bag.id, { isBest: true }));
    if (!a.ok || !b.ok) throw new Error("expected ok");
    expect((await brews.get(a.brew.id))?.isBest).toBe(false);
    expect((await brews.get(b.brew.id))?.isBest).toBe(true);
  });

  it("updates with validation and reports a missing brew", async () => {
    const { service, bag } = await setup();
    const created = await service.create(brewInput(bag.id));
    if (!created.ok) throw new Error("expected ok");
    const bad = await service.update(created.brew.id, brewInput(bag.id, { grindSetting: 0 }));
    expect(bad).toMatchObject({ ok: false });
    const good = await service.update(created.brew.id, brewInput(bag.id, { rating: 5 }));
    expect(good).toMatchObject({ ok: true, brew: { rating: 5 } });
    const gone = await service.update("00000000-0000-4000-8000-0000000000ff", brewInput(bag.id));
    expect(gone).toEqual({ ok: false, notFound: true });
  });
});
