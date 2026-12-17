import type { FieldErrors } from "../services/brew-validation";
import { type BrewService, ratioLabel } from "../services/brews";
import { describeSetting, grindInputAttrs } from "../services/grinders";
import type { Bag, Brew, BrewInput, Grinder, Method, PourStep } from "../store/types";

/** One pour step row as typed. */
export type StepDraft = { startS: string; targetTotalG: string; note: string };

/** What the brew form holds, as typed. A failed save puts it back on the page. */
export type BrewDraft = {
  /** `updatedAt` of the brew when the form was opened; empty while the brew is new. */
  version: string;
  methodId: string;
  grinderId: string;
  grindSetting: string;
  doseG: string;
  waterG: string;
  yieldG: string;
  waterTempC: string;
  totalTimeS: string;
  steps: StepDraft[];
  rating: string;
  tastingNotes: string;
  nextTime: string;
  puckPrep: string;
  isBest: boolean;
  /** `YYYY-MM-DDTHH:mm` in UTC; empty means "stamp it at save". */
  brewedAt: string;
};

export type BrewFormView = {
  /** Set when editing. */
  id?: string;
  bag: Bag;
  draft: BrewDraft;
  method: Method;
  methods: Method[];
  grinders: Grinder[];
  grinder: Grinder;
  /** For example "setting 1–40"; the grind input is bounded by it. */
  settingText: string;
  grindAttrs: { min: number; max: number; step: number };
  /** The grinder's rough range for this method, or empty. */
  rangeNote: string;
  /** For example "1:16.7"; empty until dose and water (or yield) are usable. */
  ratio: string;
  /** True when the form was prefilled from another brew. */
  prefilled: boolean;
};

export type BrewSaveResult =
  | { kind: "saved"; bagId: string }
  | { kind: "redraw"; view: BrewFormView }
  | { kind: "invalid"; status: 422; errors: FieldErrors; view: BrewFormView }
  | { kind: "conflict"; status: 409; message: string; view: BrewFormView }
  | { kind: "not_found" };

export const CONFLICT_MESSAGE =
  "This brew changed since you opened it. Nothing was saved. Reload to see the latest version and apply your edit again.";

const str = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

const strs = (form: FormData, key: string) =>
  form.getAll(key).map((v) => (typeof v === "string" ? v : ""));

/** A blank or garbled number is NaN, never 0, so the validator reports it. */
const num = (s: string) => (s.trim() === "" ? Number.NaN : Number(s));
/** Optional numbers: blank is null, garbled stays NaN. */
const opt = (s: string) => (s.trim() === "" ? null : Number(s));

const MINUTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function parseBrewedAt(s: string, now: Date): Date {
  const t = s.trim();
  if (t === "") return now;
  return MINUTE.test(t) ? new Date(`${t}:00Z`) : new Date(Number.NaN);
}

const minuteOf = (d: Date) => (Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 16));

const stepIsBlank = (s: StepDraft) =>
  s.startS.trim() === "" && s.targetTotalG.trim() === "" && s.note.trim() === "";

const stepDraft = (s: PourStep): StepDraft => ({
  startS: String(s.startS),
  targetTotalG: String(s.targetTotalG),
  note: s.note,
});

const text = (n: number | null) => (n === null ? "" : String(n));

function draftFrom(b: Brew, again: boolean): BrewDraft {
  return {
    version: again ? "" : b.updatedAt.toISOString(),
    methodId: b.methodId,
    grinderId: b.grinderId,
    grindSetting: String(b.grindSetting),
    doseG: String(b.doseG),
    waterG: text(b.waterG),
    yieldG: text(b.yieldG),
    waterTempC: text(b.waterTempC),
    totalTimeS: text(b.totalTimeS),
    steps: b.pourSteps.map(stepDraft),
    // Brew again keeps the recipe; the outcome is new, so these start empty.
    rating: again ? "" : text(b.rating),
    tastingNotes: again ? "" : b.tastingNotes,
    nextTime: b.nextTime,
    puckPrep: b.puckPrep,
    // Best is a mark on one brew; repeating a brew does not copy it.
    isBest: again ? false : b.isBest,
    brewedAt: again ? "" : minuteOf(b.brewedAt),
  };
}

export function parseDraft(form: FormData): BrewDraft {
  const starts = strs(form, "stepStart");
  const targets = strs(form, "stepTarget");
  const notes = strs(form, "stepNote");
  const rows = Math.max(starts.length, targets.length, notes.length);
  return {
    version: str(form, "version"),
    methodId: str(form, "methodId"),
    grinderId: str(form, "grinderId"),
    grindSetting: str(form, "grindSetting"),
    doseG: str(form, "doseG"),
    waterG: str(form, "waterG"),
    yieldG: str(form, "yieldG"),
    waterTempC: str(form, "waterTempC"),
    totalTimeS: str(form, "totalTimeS"),
    steps: Array.from({ length: rows }, (_, i) => ({
      startS: starts[i] ?? "",
      targetTotalG: targets[i] ?? "",
      note: notes[i] ?? "",
    })),
    rating: str(form, "rating"),
    tastingNotes: str(form, "tastingNotes"),
    nextTime: str(form, "nextTime"),
    puckPrep: str(form, "puckPrep"),
    isBest: form.get("isBest") !== null,
    brewedAt: str(form, "brewedAt"),
  };
}

/** Only the fields of the chosen method count; the others are dropped. */
function toInput(d: BrewDraft, bagId: string, method: Method, now: Date): BrewInput {
  const pourOver = method.kind === "pour_over";
  return {
    bagId,
    grinderId: d.grinderId,
    methodId: method.id,
    grindSetting: num(d.grindSetting),
    doseG: num(d.doseG),
    waterG: pourOver ? num(d.waterG) : null,
    yieldG: pourOver ? null : num(d.yieldG),
    waterTempC: opt(d.waterTempC),
    totalTimeS: opt(d.totalTimeS),
    pourSteps: pourOver
      ? d.steps
          .filter((s) => !stepIsBlank(s))
          .map((s) => ({
            startS: num(s.startS),
            targetTotalG: num(s.targetTotalG),
            note: s.note.trim(),
          }))
      : [],
    rating: opt(d.rating),
    tastingNotes: d.tastingNotes.trim(),
    nextTime: d.nextTime.trim(),
    isBest: d.isBest,
    brewedAt: parseBrewedAt(d.brewedAt, now),
    puckPrep: pourOver ? "" : d.puckPrep.trim(),
  };
}

/** HTTP only: turns forms into service calls and results into views. */
export function createBrewHandlers(service: BrewService, now: () => Date = () => new Date()) {
  async function build(
    bag: Bag,
    draft: BrewDraft,
    id?: string,
    prefilled = false,
  ): Promise<BrewFormView | null> {
    const [methods, grinders] = await Promise.all([service.methods(), service.grinders()]);
    const method = methods.find((m) => m.id === draft.methodId);
    const grinder = grinders.find((g) => g.id === draft.grinderId) ?? grinders[0];
    if (!method || !grinder) return null;
    const input = toInput(draft, bag.id, method, now());
    return {
      id,
      bag,
      draft: { ...draft, grinderId: grinder.id },
      method,
      methods,
      grinders,
      grinder,
      settingText: describeSetting(grinder),
      grindAttrs: grindInputAttrs(grinder),
      rangeNote: grinder.hints.find((h) => h.methodId === method.id)?.rangeNote ?? "",
      ratio: ratioLabel(input.doseG, method.kind === "pour_over" ? input.waterG : input.yieldG),
      prefilled,
    };
  }

  function blankDraft(methodId: string, grinderId: string): BrewDraft {
    return {
      version: "",
      methodId,
      grinderId,
      grindSetting: "",
      doseG: "",
      waterG: "",
      yieldG: "",
      waterTempC: "",
      totalTimeS: "",
      steps: [],
      rating: "",
      tastingNotes: "",
      nextTime: "",
      puckPrep: "",
      isBest: false,
      brewedAt: "",
    };
  }

  /** The add and remove buttons of the pour-step editor work without JavaScript. */
  function editSteps(draft: BrewDraft, intent: string): boolean {
    if (intent === "add_step") {
      draft.steps = [...draft.steps, { startS: "", targetTotalG: "", note: "" }];
      return true;
    }
    const m = /^remove_step:(\d+)$/.exec(intent);
    if (m) {
      const at = Number(m[1]);
      draft.steps = draft.steps.filter((_, i) => i !== at);
      return true;
    }
    return false;
  }

  return {
    /**
     * A blank form for a bag. `from` (a brew id of the same bag) prefills it, `method` (slug or
     * id) picks the method when there is no source. Null when the bag does not exist.
     */
    async blank(
      bagId: string,
      opts: { from?: string | null; method?: string | null } = {},
    ): Promise<BrewFormView | null> {
      const bag = await service.bag(bagId);
      if (!bag) return null;
      const source = opts.from ? await service.get(opts.from) : null;
      if (source && source.bagId === bag.id) {
        return build(bag, draftFrom(source, true), undefined, true);
      }
      const [methods, grinders] = await Promise.all([service.methods(), service.grinders()]);
      const wanted = opts.method?.trim();
      const method =
        methods.find((m) => m.slug === wanted || m.id === wanted) ??
        methods.find((m) => m.slug === "v60") ??
        methods[0];
      if (!method || !grinders[0]) return null;
      return build(bag, blankDraft(method.id, grinders[0].id));
    },

    async edit(id: string): Promise<BrewFormView | null> {
      const brew = await service.get(id);
      const bag = brew ? await service.bag(brew.bagId) : null;
      return brew && bag ? build(bag, draftFrom(brew, false), brew.id) : null;
    },

    /** Brew-again targets for a bag: the newest brew of each method. */
    async again(bagId: string): Promise<{ brewId: string; method: string }[]> {
      const methods = await service.methods();
      const out: { brewId: string; method: string }[] = [];
      for (const m of methods) {
        const last = await service.last(bagId, m.id);
        if (last) out.push({ brewId: last.id, method: m.name });
      }
      return out;
    },

    /** Saves a new brew of `bagId`. */
    async create(bagId: string, form: FormData): Promise<BrewSaveResult> {
      const bag = await service.bag(bagId);
      if (!bag) return { kind: "not_found" };
      const draft = parseDraft(form);
      const view = await build(bag, draft);
      if (!view) return { kind: "not_found" };
      if (editSteps(draft, str(form, "intent"))) {
        const redraw = await build(bag, draft);
        return redraw ? { kind: "redraw", view: redraw } : { kind: "not_found" };
      }
      const res = await service.create(toInput(draft, bag.id, view.method, now()));
      if (res.ok) return { kind: "saved", bagId: bag.id };
      if ("errors" in res) return { kind: "invalid", status: 422, errors: res.errors, view };
      return { kind: "not_found" };
    },

    async update(id: string, form: FormData): Promise<BrewSaveResult> {
      const existing = await service.get(id);
      const bag = existing ? await service.bag(existing.bagId) : null;
      if (!existing || !bag) return { kind: "not_found" };
      const draft = parseDraft(form);
      // The bag and method of a saved brew do not change.
      draft.methodId = existing.methodId;
      const view = await build(bag, draft, id);
      if (!view) return { kind: "not_found" };
      if (editSteps(draft, str(form, "intent"))) {
        const redraw = await build(bag, draft, id);
        return redraw ? { kind: "redraw", view: redraw } : { kind: "not_found" };
      }
      const conflict = (): BrewSaveResult => ({
        kind: "conflict",
        status: 409,
        message: CONFLICT_MESSAGE,
        view,
      });
      const openedAt = new Date(draft.version);
      if (Number.isNaN(openedAt.getTime())) return conflict();
      const res = await service.update(id, toInput(draft, bag.id, view.method, now()), openedAt);
      if (res.ok) return { kind: "saved", bagId: bag.id };
      if ("errors" in res) return { kind: "invalid", status: 422, errors: res.errors, view };
      if ("conflict" in res) return conflict();
      return { kind: "not_found" };
    },
  };
}

export type BrewHandlers = ReturnType<typeof createBrewHandlers>;
