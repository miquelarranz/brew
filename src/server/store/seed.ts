import type { Grinder, Method } from "./types";

// Same rows as the seed in drizzle/0001_schema.sql; the memory store starts from them.
export const V60_ID = "00000000-0000-4000-8000-000000000001";
export const ESPRESSO_ID = "00000000-0000-4000-8000-000000000002";
export const ENCORE_ESP_ID = "00000000-0000-4000-8000-000000000011";

export const SEED_METHODS: Method[] = [
  { id: V60_ID, slug: "v60", name: "V60", kind: "pour_over", notes: "" },
  {
    id: ESPRESSO_ID,
    slug: "espresso",
    name: "Espresso",
    kind: "espresso",
    notes: "Machine: Sage Bambino Plus.",
  },
];

export const SEED_GRINDERS: Grinder[] = [
  {
    id: ENCORE_ESP_ID,
    name: "Baratza Encore ESP",
    settingMin: 1,
    settingMax: 40,
    settingStep: 1,
    settingLabel: "setting",
    notes: "Hint ranges are rough starting points.",
    updatedAt: new Date("2026-12-16T00:00:00.000Z"),
    hints: [
      { methodId: ESPRESSO_ID, rangeNote: "5–10" },
      { methodId: V60_ID, rangeNote: "18–25" },
    ],
  },
];
