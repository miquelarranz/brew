import type { GearStore } from "../store/gear-store";
import type { Grinder, GrinderInput } from "../store/types";

/** Field name to message. A hint's field is `hint:<methodId>`. */
export type GrinderErrors = Record<string, string>;

export type GrinderResult =
  | { ok: true; grinder: Grinder }
  | { ok: false; errors: GrinderErrors }
  | { ok: false; conflict: true }
  | { ok: false; notFound: true };

type SettingShape = Pick<Grinder, "settingMin" | "settingMax" | "settingStep" | "settingLabel">;

/** How a grinder's setting reads in a brew, for example "setting 1–40". */
export function describeSetting(g: SettingShape): string {
  const base = `${g.settingLabel} ${g.settingMin}–${g.settingMax}`;
  return g.settingStep === 1 ? base : `${base}, steps of ${g.settingStep}`;
}

/** Attributes for the brew form's grind input. */
export function grindInputAttrs(g: SettingShape) {
  return { min: g.settingMin, max: g.settingMax, step: g.settingStep };
}

/** Business rules for grinders: validation, unique names, safe delete. No HTTP or SQL. */
export function createGrinderService(stores: { gear: GearStore }) {
  const { gear } = stores;

  async function check(
    input: GrinderInput,
    selfId?: string,
  ): Promise<{ errors: GrinderErrors | null; clean: GrinderInput }> {
    const errors: GrinderErrors = {};
    const name = input.name.trim();
    const label = input.settingLabel.trim();
    if (name === "") errors.name = "Name is required.";
    if (label === "") errors.settingLabel = 'Label is required, for example "setting" or "clicks".';
    if (!Number.isFinite(input.settingMin)) errors.settingMin = "Min must be a number.";
    if (!Number.isFinite(input.settingMax)) errors.settingMax = "Max must be a number.";
    if (!(Number.isFinite(input.settingStep) && input.settingStep > 0)) {
      errors.settingStep = "Step must be a number above 0.";
    }
    if (!errors.settingMin && !errors.settingMax && input.settingMin > input.settingMax) {
      errors.settingMax = "Max must be at least the min.";
    }

    const [grinders, methods] = await Promise.all([gear.listGrinders(), gear.listMethods()]);
    if (
      name !== "" &&
      grinders.some((g) => g.id !== selfId && g.name.toLowerCase() === name.toLowerCase())
    ) {
      errors.name = "Another grinder already has this name.";
    }

    const hints = [];
    for (const h of input.hints) {
      if (!methods.some((m) => m.id === h.methodId)) {
        errors[`hint:${h.methodId}`] = "Unknown method.";
        continue;
      }
      const rangeNote = h.rangeNote.trim();
      if (rangeNote !== "") hints.push({ methodId: h.methodId, rangeNote });
    }
    const clean: GrinderInput = {
      ...input,
      name,
      settingLabel: label,
      notes: input.notes.trim(),
      hints,
    };
    return { errors: Object.keys(errors).length > 0 ? errors : null, clean };
  }

  return {
    list: () => gear.listGrinders(),
    get: (id: string) => gear.getGrinder(id),
    listMethods: () => gear.listMethods(),

    async create(input: GrinderInput): Promise<GrinderResult> {
      const { errors, clean } = await check(input);
      if (errors) return { ok: false, errors };
      return { ok: true, grinder: await gear.createGrinder(clean) };
    },

    /** `openedAt` is the grinder's `updatedAt` when the form was opened. */
    async update(id: string, input: GrinderInput, openedAt: Date): Promise<GrinderResult> {
      if (!(await gear.getGrinder(id))) return { ok: false, notFound: true };
      const { errors, clean } = await check(input, id);
      if (errors) return { ok: false, errors };
      const saved = await gear.updateGrinder(id, clean, openedAt);
      if (saved === "stale") return { ok: false, conflict: true };
      if (saved === "not_found") return { ok: false, notFound: true };
      return { ok: true, grinder: saved };
    },

    remove: (id: string) => gear.deleteGrinder(id),
  };
}

export type GrinderService = ReturnType<typeof createGrinderService>;
