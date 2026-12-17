import { describe, expect, it } from "vitest";
import { createMemoryStores } from "../store/memory";
import type { BagInput } from "../store/types";
import { createBagService } from "./bags";

const NOW = new Date("2026-12-16T12:00:00Z");
const input = (over: Partial<BagInput> = {}): BagInput => ({
  roaster: "",
  name: "Ethiopia Guji",
  origin: "",
  process: "",
  variety: "",
  roastDate: null,
  status: "open",
  notes: "",
  ...over,
});

function setup() {
  const stores = createMemoryStores();
  return { stores, service: createBagService(stores, () => NOW) };
}

describe("bag service", () => {
  it("saves a bag with only a name", async () => {
    const { service } = setup();
    const res = await service.create(input());
    expect(res.ok).toBe(true);
  });

  it("requires a name", async () => {
    const { service } = setup();
    expect(await service.create(input({ name: "  " }))).toEqual({
      ok: false,
      errors: { name: "Name is required." },
    });
  });

  it("trims text fields", async () => {
    const { service } = setup();
    const res = await service.create(input({ name: " Guji ", roaster: " Nomad " }));
    expect(res.ok && res.bag.name).toBe("Guji");
    expect(res.ok && res.bag.roaster).toBe("Nomad");
  });

  it("rejects a future roast date but allows today", async () => {
    const { service } = setup();
    const bad = await service.create(input({ roastDate: "2026-12-17" }));
    expect(bad).toEqual({
      ok: false,
      errors: { roastDate: "Roast date cannot be in the future." },
    });
    expect((await service.create(input({ roastDate: "2026-12-16" }))).ok).toBe(true);
  });

  it("rejects an invalid roast date", async () => {
    const { service } = setup();
    const res = await service.create(input({ roastDate: "2026-02-31" }));
    expect(res.ok).toBe(false);
  });

  it("rejects an unknown status", async () => {
    const { service } = setup();
    const res = await service.create(input({ status: "gone" as never }));
    expect(!res.ok && "errors" in res && res.errors.status).toBeTruthy();
  });

  it("lists open bags before finished ones, newest first", async () => {
    const { service } = setup();
    const a = await service.create(input({ name: "A" }));
    const b = await service.create(input({ name: "B", status: "finished" }));
    const c = await service.create(input({ name: "C" }));
    if (!a.ok || !b.ok || !c.ok) throw new Error("setup");
    expect((await service.list()).map((x) => x.name)).toEqual(["C", "A", "B"]);
  });

  it("update validates and reports not found", async () => {
    const { service } = setup();
    expect(await service.update("nope", input())).toEqual({ ok: false, notFound: true });
    const created = await service.create(input());
    if (!created.ok) throw new Error("setup");
    const bad = await service.update(created.bag.id, input({ name: "" }));
    expect(bad.ok).toBe(false);
  });

  it("finishing keeps the bag and its brews visible", async () => {
    const { service, stores } = setup();
    const created = await service.create(input());
    if (!created.ok) throw new Error("setup");
    const [method] = await stores.gear.listMethods();
    const [grinder] = await stores.gear.listGrinders();
    if (!method || !grinder) throw new Error("seed");
    await stores.brews.create({
      bagId: created.bag.id,
      grinderId: grinder.id,
      methodId: method.id,
      grindSetting: grinder.settingMin,
      doseG: 15,
      waterG: 250,
      yieldG: null,
      waterTempC: null,
      totalTimeS: null,
      pourSteps: [],
      rating: null,
      tastingNotes: "",
      nextTime: "",
      isBest: false,
      brewedAt: NOW,
      puckPrep: "",
    });
    const res = await service.finish(created.bag.id);
    expect(res.ok && res.bag.status).toBe("finished");
    const detail = await service.detail(created.bag.id);
    expect(detail?.bag.status).toBe("finished");
    expect(detail?.brews).toHaveLength(1);
    expect((await service.list()).map((b) => b.id)).toContain(created.bag.id);
    expect((await service.listOpen()).map((b) => b.id)).not.toContain(created.bag.id);
  });

  it("treats a malformed id as not found without reaching the store", async () => {
    const { service } = setup();
    expect(await service.get("xyz")).toBeNull();
    expect(await service.detail("xyz")).toBeNull();
    expect(await service.update("xyz", input())).toEqual({ ok: false, notFound: true });
    expect(await service.finish("xyz")).toEqual({ ok: false, notFound: true });
    expect(await service.reopen("xyz")).toEqual({ ok: false, notFound: true });
  });

  it("finish reports not found", async () => {
    const { service } = setup();
    expect(await service.finish("nope")).toEqual({ ok: false, notFound: true });
  });

  it("reopen sets status back to open", async () => {
    const { service } = setup();
    const created = await service.create(input({ status: "finished" }));
    if (!created.ok) throw new Error("setup");
    const res = await service.reopen(created.bag.id);
    expect(res.ok && res.bag.status).toBe("open");
  });
});
