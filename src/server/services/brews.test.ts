import { describe, expect, it } from "vitest";
import { createMemoryStores } from "../store/memory";
import { ESPRESSO_ID, V60_ID } from "../store/seed";
import { bagInput, brewInput } from "../store/stores.contract";
import { createBrewService, ratioLabel } from "./brews";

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
    const bad = await service.update(
      created.brew.id,
      brewInput(bag.id, { grindSetting: 0 }),
      created.brew.updatedAt,
    );
    expect(bad).toMatchObject({ ok: false });
    const good = await service.update(
      created.brew.id,
      brewInput(bag.id, { rating: 5 }),
      created.brew.updatedAt,
    );
    expect(good).toMatchObject({ ok: true, brew: { rating: 5 } });
    const gone = await service.update(
      "00000000-0000-4000-8000-0000000000ff",
      brewInput(bag.id),
      new Date(),
    );
    expect(gone).toEqual({ ok: false, notFound: true });
  });

  it("reports a conflict and saves nothing when the brew changed meanwhile", async () => {
    const { service, bag, brews } = await setup();
    const created = await service.create(brewInput(bag.id, { rating: 3 }));
    if (!created.ok) throw new Error("expected ok");
    const opened = created.brew.updatedAt;
    await service.update(created.brew.id, brewInput(bag.id, { rating: 4 }), opened);
    const stale = await service.update(created.brew.id, brewInput(bag.id, { rating: 5 }), opened);
    expect(stale).toEqual({ ok: false, conflict: true });
    expect((await brews.get(created.brew.id))?.rating).toBe(4);
  });

  it("finds the last brew of a bag and method", async () => {
    const { service, bag } = await setup();
    await service.create(brewInput(bag.id, { brewedAt: new Date("2026-12-01T08:00:00Z") }));
    const newer = await service.create(
      brewInput(bag.id, { brewedAt: new Date("2026-12-05T08:00:00Z") }),
    );
    if (!newer.ok) throw new Error("expected ok");
    expect((await service.last(bag.id, V60_ID))?.id).toBe(newer.brew.id);
    expect(await service.last(bag.id, ESPRESSO_ID)).toBeNull();
    expect(await service.last("nope", V60_ID)).toBeNull();
  });

  it("rejects a malformed bag id as not found", async () => {
    const { service } = await setup();
    expect(await service.create(brewInput("nope"))).toEqual({ ok: false, notFound: true });
  });
});

describe("ratioLabel", () => {
  it("formats water or yield per dose", () => {
    expect(ratioLabel(15, 250)).toBe("1:16.7");
    expect(ratioLabel(18, 36)).toBe("1:2.0");
  });
  it("is empty when a number is missing or unusable", () => {
    expect(ratioLabel(0, 36)).toBe("");
    expect(ratioLabel(18, null)).toBe("");
    expect(ratioLabel(Number.NaN, 36)).toBe("");
    expect(ratioLabel(18, 0)).toBe("");
  });
});
