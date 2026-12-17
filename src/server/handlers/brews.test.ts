import { describe, expect, it } from "vitest";
import { createBrewService } from "../services/brews";
import { createMemoryStores } from "../store/memory";
import { ENCORE_ESP_ID, ESPRESSO_ID, V60_ID } from "../store/seed";
import { bagInput, brewInput } from "../store/stores.contract";
import { createBrewHandlers } from "./brews";

const NOW = new Date("2026-12-17T09:30:15Z");

async function setup() {
  const stores = createMemoryStores();
  const bag = await stores.bags.create(bagInput());
  const handlers = createBrewHandlers(createBrewService(stores), () => NOW);
  return { ...stores, handlers, bag };
}

function form(fields: Record<string, string | string[]>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    for (const item of Array.isArray(v) ? v : [v]) f.append(k, item);
  }
  return f;
}

const v60 = (over: Record<string, string | string[]> = {}) =>
  form({
    version: "",
    methodId: V60_ID,
    grinderId: ENCORE_ESP_ID,
    grindSetting: "20",
    doseG: "15",
    waterG: "250",
    waterTempC: "94",
    totalTimeS: "180",
    stepStart: ["0", "45", "90"],
    stepTarget: ["50", "150", "250"],
    stepNote: ["bloom", "", "slow"],
    ...over,
  });

describe("brew handlers: create", () => {
  it("saves a V60 brew with 3 pour steps in order", async () => {
    const { handlers, bag, brews } = await setup();
    const res = await handlers.create(bag.id, v60());
    expect(res).toEqual({ kind: "saved", bagId: bag.id });
    const [saved] = await brews.list();
    expect(saved?.pourSteps).toEqual([
      { startS: 0, targetTotalG: 50, note: "bloom" },
      { startS: 45, targetTotalG: 150, note: "" },
      { startS: 90, targetTotalG: 250, note: "slow" },
    ]);
    // Blank brew time is stamped at save.
    expect(saved?.brewedAt).toEqual(NOW);
  });

  it("saves an espresso brew with yield, time and puck prep, and shows the ratio", async () => {
    const { handlers, bag, brews } = await setup();
    const fields = {
      methodId: ESPRESSO_ID,
      grinderId: ENCORE_ESP_ID,
      grindSetting: "7",
      doseG: "18",
      yieldG: "36",
      totalTimeS: "28",
      puckPrep: "WDT",
      // Pour-over leftovers are ignored for espresso.
      waterG: "250",
      stepStart: "0",
      stepTarget: "50",
      stepNote: "",
    };
    const res = await handlers.create(bag.id, form(fields));
    expect(res.kind).toBe("saved");
    const [saved] = await brews.list();
    expect(saved).toMatchObject({
      doseG: 18,
      yieldG: 36,
      totalTimeS: 28,
      puckPrep: "WDT",
      waterG: null,
    });
    expect(saved?.pourSteps).toEqual([]);
    const view = await handlers.edit(saved?.id ?? "");
    expect(view?.ratio).toBe("1:2.0");
  });

  it.each(["0", "41"])(
    "refuses grind setting %s on the Encore ESP and saves nothing",
    async (v) => {
      const { handlers, bag, brews } = await setup();
      const res = await handlers.create(bag.id, v60({ grindSetting: v }));
      expect(res).toMatchObject({
        kind: "invalid",
        status: 422,
        errors: { grindSetting: expect.any(String) },
      });
      expect(await brews.list()).toHaveLength(0);
    },
  );

  it("keeps everything typed when validation fails", async () => {
    const { handlers, bag } = await setup();
    const res = await handlers.create(
      bag.id,
      v60({ grindSetting: "41", tastingNotes: " Bright ", nextTime: "finer", isBest: "on" }),
    );
    if (res.kind !== "invalid") throw new Error("expected invalid");
    expect(res.view.draft).toMatchObject({
      grindSetting: "41",
      doseG: "15",
      waterG: "250",
      waterTempC: "94",
      totalTimeS: "180",
      tastingNotes: " Bright ",
      nextTime: "finer",
      isBest: true,
    });
    expect(res.view.draft.steps).toHaveLength(3);
    expect(res.view.ratio).toBe("1:16.7");
  });

  it("reports garbled numbers as field errors instead of saving zero", async () => {
    const { handlers, bag, brews } = await setup();
    const res = await handlers.create(bag.id, v60({ doseG: "abc", waterTempC: "hot" }));
    expect(res).toMatchObject({
      kind: "invalid",
      errors: { doseG: expect.any(String), waterTempC: expect.any(String) },
    });
    expect(await brews.list()).toHaveLength(0);
  });

  it("drops blank step rows and rejects a half-filled one", async () => {
    const { handlers, bag, brews } = await setup();
    const ok = await handlers.create(
      bag.id,
      v60({ stepStart: ["0", ""], stepTarget: ["50", ""], stepNote: ["", ""] }),
    );
    expect(ok.kind).toBe("saved");
    expect((await brews.list())[0]?.pourSteps).toHaveLength(1);
    const bad = await handlers.create(
      bag.id,
      v60({ stepStart: ["0", "30"], stepTarget: ["50", ""], stepNote: ["", ""] }),
    );
    expect(bad).toMatchObject({ kind: "invalid", errors: { pourSteps: expect.any(String) } });
  });

  it("marking best unmarks the previous best of the bag and method", async () => {
    const { handlers, bag, brews } = await setup();
    await handlers.create(bag.id, v60({ isBest: "on" }));
    await handlers.create(bag.id, v60({ isBest: "on" }));
    const best = (await brews.list()).filter((b) => b.isBest);
    expect(best).toHaveLength(1);
  });

  it("adds and removes a step row without saving", async () => {
    const { handlers, bag, brews } = await setup();
    const added = await handlers.create(bag.id, v60({ intent: "add_step" }));
    if (added.kind !== "redraw") throw new Error("expected redraw");
    expect(added.view.draft.steps).toHaveLength(4);
    const removed = await handlers.create(bag.id, v60({ intent: "remove_step:1" }));
    if (removed.kind !== "redraw") throw new Error("expected redraw");
    expect(removed.view.draft.steps.map((s) => s.startS)).toEqual(["0", "90"]);
    expect(await brews.list()).toHaveLength(0);
  });

  it("answers not found for an unknown or malformed bag", async () => {
    const { handlers } = await setup();
    expect(await handlers.create("nope", v60())).toEqual({ kind: "not_found" });
    expect(await handlers.create("00000000-0000-4000-8000-0000000000ff", v60())).toEqual({
      kind: "not_found",
    });
  });
});

describe("brew handlers: brew again", () => {
  it("prefills everything except brew time, rating and tasting notes", async () => {
    const { handlers, bag, brews } = await setup();
    const source = await brews.create(
      brewInput(bag.id, {
        rating: 5,
        tastingNotes: "Great",
        nextTime: "Try 93 °C",
        isBest: true,
        waterTempC: 93,
        pourSteps: [{ startS: 0, targetTotalG: 50, note: "bloom" }],
      }),
    );
    const view = await handlers.blank(bag.id, { from: source.id });
    expect(view?.draft).toMatchObject({
      version: "",
      methodId: V60_ID,
      grinderId: ENCORE_ESP_ID,
      grindSetting: "20",
      doseG: "15",
      waterG: "250",
      waterTempC: "93",
      totalTimeS: "180",
      nextTime: "Try 93 °C",
      rating: "",
      tastingNotes: "",
      brewedAt: "",
      isBest: false,
    });
    expect(view?.draft.steps).toEqual([{ startS: "0", targetTotalG: "50", note: "bloom" }]);
    expect(view?.prefilled).toBe(true);
    // Saving it stamps a new brew time.
    const saved = await handlers.create(bag.id, form({ ...formFields(view), brewedAt: "" }));
    expect(saved.kind).toBe("saved");
    const newest = (await brews.list())[0];
    expect(newest?.id).not.toBe(source.id);
    expect(newest?.brewedAt).toEqual(NOW);
  });

  it("ignores a source from another bag or an unknown id", async () => {
    const { handlers, bag, brews } = await setup();
    const other = await (await setup()).brews.create(brewInput(bag.id));
    expect((await handlers.blank(bag.id, { from: other.id }))?.prefilled).toBe(false);
    expect((await handlers.blank(bag.id, { from: "nope" }))?.draft.doseG).toBe("");
    expect(brews).toBeDefined();
  });

  it("offers the last brew of each method", async () => {
    const { handlers, bag, brews } = await setup();
    const a = await brews.create(brewInput(bag.id));
    const e = await brews.create(
      brewInput(bag.id, { methodId: ESPRESSO_ID, waterG: null, yieldG: 36 }),
    );
    expect(await handlers.again(bag.id)).toEqual([
      { brewId: e.id, method: "Espresso" },
      { brewId: a.id, method: "V60" },
    ]);
  });

  it("picks the method from the query when there is no source", async () => {
    const { handlers, bag } = await setup();
    expect((await handlers.blank(bag.id))?.method.slug).toBe("v60");
    expect((await handlers.blank(bag.id, { method: "espresso" }))?.method.slug).toBe("espresso");
    expect((await handlers.blank(bag.id, { method: "zzz" }))?.method.slug).toBe("v60");
    expect(await handlers.blank("nope")).toBeNull();
  });
});

describe("brew handlers: edit", () => {
  it("saves an edit from the current copy", async () => {
    const { handlers, bag, brews } = await setup();
    const created = await brews.create(brewInput(bag.id));
    const view = await handlers.edit(created.id);
    if (!view) throw new Error("expected view");
    const res = await handlers.update(created.id, form({ ...formFields(view), rating: "4" }));
    expect(res).toEqual({ kind: "saved", bagId: bag.id });
    expect((await brews.get(created.id))?.rating).toBe(4);
  });

  it("shows a conflict and saves nothing when the brew changed meanwhile", async () => {
    const { handlers, bag, brews } = await setup();
    const created = await brews.create(brewInput(bag.id));
    const view = await handlers.edit(created.id);
    if (!view) throw new Error("expected view");
    const fields = formFields(view);
    await handlers.update(created.id, form({ ...fields, rating: "2" }));
    const res = await handlers.update(created.id, form({ ...fields, rating: "5" }));
    expect(res).toMatchObject({ kind: "conflict", status: 409, message: expect.any(String) });
    if (res.kind === "conflict") expect(res.view.draft.rating).toBe("5");
    expect((await brews.get(created.id))?.rating).toBe(2);
  });

  it("treats a missing version as a conflict", async () => {
    const { handlers, bag, brews } = await setup();
    const created = await brews.create(brewInput(bag.id));
    const view = await handlers.edit(created.id);
    if (!view) throw new Error("expected view");
    const res = await handlers.update(created.id, form({ ...formFields(view), version: "" }));
    expect(res.kind).toBe("conflict");
  });

  it("answers not found for unknown or malformed ids", async () => {
    const { handlers } = await setup();
    expect(await handlers.edit("nope")).toBeNull();
    expect(await handlers.update("nope", v60())).toEqual({ kind: "not_found" });
  });
});

/** The form a browser would send for a view. */
function formFields(view: Awaited<ReturnType<ReturnType<typeof createBrewHandlers>["edit"]>>) {
  if (!view) throw new Error("expected view");
  const d = view.draft;
  return {
    version: d.version,
    methodId: d.methodId,
    grinderId: d.grinderId,
    grindSetting: d.grindSetting,
    doseG: d.doseG,
    waterG: d.waterG,
    yieldG: d.yieldG,
    waterTempC: d.waterTempC,
    totalTimeS: d.totalTimeS,
    stepStart: d.steps.map((s) => s.startS),
    stepTarget: d.steps.map((s) => s.targetTotalG),
    stepNote: d.steps.map((s) => s.note),
    rating: d.rating,
    tastingNotes: d.tastingNotes,
    nextTime: d.nextTime,
    puckPrep: d.puckPrep,
    brewedAt: d.brewedAt,
    ...(d.isBest ? { isBest: "on" } : {}),
  };
}
