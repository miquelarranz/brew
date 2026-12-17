import { describe, expect, it } from "vitest";
import { createMemoryStores } from "../store/memory";
import { ENCORE_ESP_ID, ESPRESSO_ID, V60_ID } from "../store/seed";
import { brewInput } from "../store/stores.contract";
import type { GrinderInput } from "../store/types";
import { createGrinderService, describeSetting, grindInputAttrs } from "./grinders";

const input = (over: Partial<GrinderInput> = {}): GrinderInput => ({
  name: "Comandante C40",
  settingMin: 0,
  settingMax: 30,
  settingStep: 1,
  settingLabel: "clicks",
  notes: "",
  hints: [{ methodId: V60_ID, rangeNote: "20–26" }],
  ...over,
});

function setup() {
  const stores = createMemoryStores();
  return { stores, service: createGrinderService(stores) };
}

describe("grinder service", () => {
  it("creates a valid grinder", async () => {
    const { service, stores } = setup();
    const res = await service.create(input());
    expect(res.ok).toBe(true);
    expect((await stores.gear.listGrinders()).map((g) => g.name)).toContain("Comandante C40");
  });

  it("rejects min greater than max and saves nothing", async () => {
    const { service, stores } = setup();
    const res = await service.create(input({ settingMin: 40, settingMax: 1 }));
    expect(res).toMatchObject({ ok: false, errors: { settingMax: expect.any(String) } });
    expect(await stores.gear.listGrinders()).toHaveLength(1);
  });

  it("checks every field", async () => {
    const { service } = setup();
    const res = await service.create(
      input({
        name: "  ",
        settingStep: 0,
        settingLabel: "",
        settingMin: Number.NaN,
        hints: [{ methodId: "nope", rangeNote: "1" }],
      }),
    );
    if (res.ok || !("errors" in res)) throw new Error("expected errors");
    expect(Object.keys(res.errors).sort()).toEqual(
      ["hint:nope", "name", "settingLabel", "settingMin", "settingStep"].sort(),
    );
  });

  it("refuses a name already taken, but not the grinder's own name", async () => {
    const { service } = setup();
    const taken = await service.create(input({ name: "baratza encore esp" }));
    expect(taken).toMatchObject({ ok: false, errors: { name: expect.any(String) } });
    const grinder = (await service.list())[0];
    if (!grinder) throw new Error("no grinder");
    const same = await service.update(
      ENCORE_ESP_ID,
      input({ name: grinder.name }),
      grinder.updatedAt,
    );
    expect(same.ok).toBe(true);
  });

  it("drops empty range notes", async () => {
    const { service } = setup();
    const res = await service.create(
      input({
        hints: [
          { methodId: V60_ID, rangeNote: " " },
          { methodId: ESPRESSO_ID, rangeNote: "3–5" },
        ],
      }),
    );
    if (!res.ok) throw new Error("expected ok");
    expect(res.grinder.hints).toEqual([{ methodId: ESPRESSO_ID, rangeNote: "3–5" }]);
  });

  it("reports a conflict when the grinder changed meanwhile", async () => {
    const { service, stores } = setup();
    const opened = (await stores.gear.getGrinder(ENCORE_ESP_ID))?.updatedAt as Date;
    expect((await service.update(ENCORE_ESP_ID, input({ name: "A" }), opened)).ok).toBe(true);
    const res = await service.update(ENCORE_ESP_ID, input({ name: "B" }), opened);
    expect(res).toEqual({ ok: false, conflict: true });
    expect((await stores.gear.getGrinder(ENCORE_ESP_ID))?.name).toBe("A");
  });

  it("reports not found on update and delete", async () => {
    const { service } = setup();
    const id = "00000000-0000-4000-8000-0000000000ff";
    expect(await service.update(id, input(), new Date())).toEqual({ ok: false, notFound: true });
    expect(await service.remove(id)).toBe("not_found");
  });

  it("refuses to delete a grinder used by a brew", async () => {
    const { service, stores } = setup();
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
    expect(await service.remove(ENCORE_ESP_ID)).toBe("has_brews");
  });
});

describe("setting display", () => {
  const encore = { settingMin: 1, settingMax: 40, settingStep: 1, settingLabel: "setting" };
  it("reads like the brew form", () => {
    expect(describeSetting(encore)).toBe("setting 1–40");
    expect(describeSetting({ ...encore, settingStep: 0.5 })).toBe("setting 1–40, steps of 0.5");
  });
  it("gives the brew form its input constraints", () => {
    expect(grindInputAttrs(encore)).toEqual({ min: 1, max: 40, step: 1 });
  });
});
