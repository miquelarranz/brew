export type MethodKind = "pour_over" | "espresso";

export type Method = { id: string; slug: string; name: string; kind: MethodKind; notes: string };

export type GrinderHint = { methodId: string; rangeNote: string };

export type GrinderInput = {
  name: string;
  settingMin: number;
  settingMax: number;
  settingStep: number;
  settingLabel: string;
  notes: string;
  hints: GrinderHint[];
};

/** `updatedAt` is millisecond precise so it survives a round trip through a form. */
export type Grinder = GrinderInput & { id: string; updatedAt: Date };

export type BagStatus = "open" | "finished";

export type BagInput = {
  roaster: string;
  name: string;
  origin: string;
  process: string;
  variety: string;
  /** ISO date (YYYY-MM-DD) or null. */
  roastDate: string | null;
  status: BagStatus;
  notes: string;
};

export type Bag = BagInput & { id: string; createdAt: Date };

export type PourStep = { startS: number; targetTotalG: number; note: string };

export type BrewInput = {
  bagId: string;
  grinderId: string;
  methodId: string;
  grindSetting: number;
  doseG: number;
  waterG: number | null;
  yieldG: number | null;
  waterTempC: number | null;
  totalTimeS: number | null;
  /** In order; the array position is the step order. */
  pourSteps: PourStep[];
  rating: number | null;
  tastingNotes: string;
  nextTime: string;
  isBest: boolean;
  brewedAt: Date;
  puckPrep: string;
};

/** `updatedAt` is millisecond precise so it survives a round trip through a form. */
export type Brew = BrewInput & { id: string; updatedAt: Date };
