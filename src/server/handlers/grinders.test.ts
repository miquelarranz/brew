import { describe, expect, it } from "vitest";
import { createGrinderService } from "../services/grinders";
import { createMemoryStores } from "../store/memory";
import { ENCORE_ESP_ID, ESPRESSO_ID, V60_ID } from "../store/seed";
import { brewInput } from "../store/stores.contract";
import { createGrinderHandlers } from "./grinders";

function setup() {
  const stores = createMemoryStores();
  return { stores, handlers: createGrinderHandlers(createGrinderService(stores)) };
}

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

const valid = {
  name: "Comandante C40",
  settingMin: "0",
  settingMax: "30",
  settingStep: "1",
  settingLabel: "clicks",
  notes: "",
  [`hint_${V60_ID}`]: "20–26",
  [`hint_${ESPRESSO_ID}`]: "",
};

describe("grinder handlers", () => {
  it("lists the seeded Encore ESP with its range and notes per method", async () => {
    const { handlers } = setup();
    const view = await handlers.list();
    const encore = view.rows.find((r) => r.id === ENCORE_ESP_ID);
    expect(encore).toMatchObject({ name: "Baratza Encore ESP", range: "setting 1–40" });
    expect(encore?.hints).toEqual([
      { method: "Espresso", rangeNote: "5–10" },
      { method: "V60", rangeNote: "18–25" },
    ]);
  });

  it("returns no rows when there are no grinders", async () => {
    const { handlers, stores } = setup();
    await stores.gear.deleteGrinder(ENCORE_ESP_ID);
    expect((await handlers.list()).rows).toEqual([]);
  });

  it("opens the form with the draft, one hint line per method and a preview", async () => {
    const { handlers } = setup();
    const view = await handlers.edit(ENCORE_ESP_ID);
    if (!view) throw new Error("expected view");
    expect(view.draft).toMatchObject({
      name: "Baratza Encore ESP",
      settingMin: "1",
      settingMax: "40",
    });
    expect(view.draft.version).not.toBe("");
    expect(view.methods.map((m) => m.name)).toEqual(["Espresso", "V60"]);
    expect(view.preview).toBe("setting 1–40");
    expect(await handlers.edit("00000000-0000-4000-8000-0000000000ff")).toBeNull();
  });

  it("saves a new grinder", async () => {
    const { handlers, stores } = setup();
    expect(await handlers.save(undefined, form(valid))).toMatchObject({ kind: "saved" });
    expect(await stores.gear.listGrinders()).toHaveLength(2);
  });

  it("shows a field error and keeps the draft when min is above max", async () => {
    const { handlers, stores } = setup();
    const res = await handlers.save(
      undefined,
      form({ ...valid, settingMin: "40", settingMax: "1" }),
    );
    expect(res).toMatchObject({ kind: "invalid", status: 422 });
    if (res.kind !== "invalid") throw new Error();
    expect(res.errors.settingMax).toBeTruthy();
    expect(res.view.draft.settingMin).toBe("40");
    expect(await stores.gear.listGrinders()).toHaveLength(1);
  });

  it("treats a blank number as an error, not as 0", async () => {
    const { handlers } = setup();
    const res = await handlers.save(undefined, form({ ...valid, settingMin: "" }));
    expect(res).toMatchObject({ kind: "invalid" });
  });

  it("shows a conflict message and saves nothing when the grinder changed meanwhile", async () => {
    const { handlers, stores } = setup();
    const opened = (await handlers.edit(ENCORE_ESP_ID))?.draft;
    if (!opened) throw new Error();
    const body = (name: string) =>
      form({ ...valid, name, version: opened.version, [`hint_${V60_ID}`]: "18–25" });
    expect(await handlers.save(ENCORE_ESP_ID, body("First"))).toMatchObject({ kind: "saved" });
    const res = await handlers.save(ENCORE_ESP_ID, body("Second"));
    expect(res).toMatchObject({ kind: "conflict", status: 409 });
    if (res.kind !== "conflict") throw new Error();
    expect(res.message).toMatch(/changed/i);
    expect(res.view.draft.name).toBe("Second");
    expect((await stores.gear.getGrinder(ENCORE_ESP_ID))?.name).toBe("First");
  });

  it("treats a missing or garbled version as a conflict", async () => {
    const { handlers } = setup();
    expect(await handlers.save(ENCORE_ESP_ID, form(valid))).toMatchObject({ kind: "conflict" });
  });

  it("answers not found when saving a grinder that is gone", async () => {
    const { handlers } = setup();
    const id = "00000000-0000-4000-8000-0000000000ff";
    expect(await handlers.save(id, form({ ...valid, version: new Date().toISOString() }))).toEqual({
      kind: "not_found",
    });
  });

  it("refuses to delete a grinder used by a brew, with an explanation", async () => {
    const { handlers, stores } = setup();
    const bag = await stores.bags.create({
      roaster: "r",
      name: "n",
      origin: "",
      process: "",
      variety: "",
      roastDate: null,
      status: "open",
      notes: "",
    });
    await stores.brews.create(brewInput(bag.id));
    const res = await handlers.remove(ENCORE_ESP_ID);
    expect(res).toMatchObject({ kind: "refused", status: 409 });
    if (res.kind !== "refused") throw new Error();
    expect(res.message).toMatch(/used by/i);
    expect(await stores.gear.getGrinder(ENCORE_ESP_ID)).not.toBeNull();
  });

  it("deletes an unused grinder", async () => {
    const { handlers, stores } = setup();
    expect(await handlers.remove(ENCORE_ESP_ID)).toEqual({ kind: "deleted" });
    expect(await stores.gear.getGrinder(ENCORE_ESP_ID)).toBeNull();
    expect(await handlers.remove(ENCORE_ESP_ID)).toEqual({ kind: "not_found" });
  });

  it("treats an id that is not a UUID as not found without reaching the service", async () => {
    const { handlers } = setup();
    expect(await handlers.edit("nope")).toBeNull();
    expect(await handlers.save("nope", form(valid))).toEqual({ kind: "not_found" });
    expect(await handlers.remove("nope")).toEqual({ kind: "not_found" });
  });

  it("shows no preview while the minimum is above the maximum", async () => {
    const { handlers } = setup();
    const res = await handlers.save(
      undefined,
      form({ ...valid, settingMin: "50", settingMax: "10" }),
    );
    expect(res.kind).toBe("invalid");
    if (res.kind === "invalid") expect(res.view.preview).toBe("");
  });
});
