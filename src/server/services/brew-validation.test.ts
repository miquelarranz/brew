import { describe, expect, it } from "vitest";
import { ENCORE_ESP_ID, ESPRESSO_ID, SEED_GRINDERS, SEED_METHODS, V60_ID } from "../store/seed";
import type { BrewInput } from "../store/types";
import { validateBrew } from "./brew-validation";

const grinder = SEED_GRINDERS[0] as (typeof SEED_GRINDERS)[number];
const v60 = SEED_METHODS.find((m) => m.id === V60_ID) as (typeof SEED_METHODS)[number];
const espresso = SEED_METHODS.find((m) => m.id === ESPRESSO_ID) as (typeof SEED_METHODS)[number];

const base = (over: Partial<BrewInput> = {}): BrewInput => ({
  bagId: "b",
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

describe("validateBrew", () => {
  it("accepts a valid V60 and a valid espresso brew", () => {
    expect(validateBrew(base(), v60, grinder)).toEqual({});
    const shot = base({
      methodId: ESPRESSO_ID,
      grindSetting: 7,
      waterG: null,
      yieldG: 36,
      puckPrep: "WDT",
    });
    expect(validateBrew(shot, espresso, grinder)).toEqual({});
  });

  it("rejects a grind setting outside the grinder range", () => {
    expect(validateBrew(base({ grindSetting: 0 }), v60, grinder).grindSetting).toMatch(/1.*40/);
    expect(validateBrew(base({ grindSetting: 41 }), v60, grinder).grindSetting).toBeDefined();
    expect(validateBrew(base({ grindSetting: 1 }), v60, grinder)).toEqual({});
    expect(validateBrew(base({ grindSetting: 40 }), v60, grinder)).toEqual({});
  });

  it("rejects a setting that is not a multiple of the step", () => {
    expect(validateBrew(base({ grindSetting: 20.5 }), v60, grinder).grindSetting).toBeDefined();
  });

  it("requires water for pour-over and rejects yield-only", () => {
    expect(validateBrew(base({ waterG: null }), v60, grinder).waterG).toBeDefined();
    expect(validateBrew(base({ waterG: 0 }), v60, grinder).waterG).toBeDefined();
  });

  it("requires yield for espresso", () => {
    const shot = base({ methodId: ESPRESSO_ID, waterG: null, yieldG: null });
    expect(validateBrew(shot, espresso, grinder).yieldG).toBeDefined();
  });

  it("rejects pour steps and bad numbers", () => {
    expect(validateBrew(base({ doseG: 0 }), v60, grinder).doseG).toBeDefined();
    expect(validateBrew(base({ rating: 6 }), v60, grinder).rating).toBeDefined();
    expect(validateBrew(base({ rating: 2.5 }), v60, grinder).rating).toBeDefined();
    expect(validateBrew(base({ waterTempC: 120 }), v60, grinder).waterTempC).toBeDefined();
    expect(validateBrew(base({ totalTimeS: -1 }), v60, grinder).totalTimeS).toBeDefined();
    expect(validateBrew(base({ brewedAt: new Date("x") }), v60, grinder).brewedAt).toBeDefined();
  });

  it("checks pour steps order and totals", () => {
    const steps = [
      { startS: 0, targetTotalG: 50, note: "" },
      { startS: 45, targetTotalG: 150, note: "" },
    ];
    expect(validateBrew(base({ pourSteps: steps }), v60, grinder)).toEqual({});
    const backwards = [steps[1], steps[0]] as typeof steps;
    expect(validateBrew(base({ pourSteps: backwards }), v60, grinder).pourSteps).toBeDefined();
    const over = [{ startS: 0, targetTotalG: 300, note: "" }];
    expect(validateBrew(base({ pourSteps: over }), v60, grinder).pourSteps).toBeDefined();
    const shot = base({ methodId: ESPRESSO_ID, waterG: null, yieldG: 36, pourSteps: steps });
    expect(validateBrew(shot, espresso, grinder).pourSteps).toBeDefined();
  });

  it("allows puck prep only for espresso", () => {
    expect(validateBrew(base({ puckPrep: "WDT" }), v60, grinder).puckPrep).toBeDefined();
  });
});
