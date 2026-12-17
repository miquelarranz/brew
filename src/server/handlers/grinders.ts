import { describeSetting, type GrinderErrors, type GrinderService } from "../services/grinders";
import type { Grinder, GrinderInput, Method } from "../store/types";

/** What the grinder form holds, as typed. A failed save puts it back on the page. */
export type GrinderDraft = {
  /** `updatedAt` of the grinder when the form was opened; empty while the grinder is new. */
  version: string;
  name: string;
  settingMin: string;
  settingMax: string;
  settingStep: string;
  settingLabel: string;
  notes: string;
  /** Range note per method id. */
  hints: Record<string, string>;
};

export type GrinderFormView = {
  id?: string;
  draft: GrinderDraft;
  methods: Method[];
  /** How the setting will read in a brew, for example "setting 1–40"; empty when the numbers are unusable. */
  preview: string;
};

export type GrinderListView = {
  rows: {
    id: string;
    name: string;
    range: string;
    hints: { method: string; rangeNote: string }[];
  }[];
};

export type SaveResult =
  | { kind: "saved"; id: string }
  | { kind: "invalid"; status: 422; errors: GrinderErrors; view: GrinderFormView }
  | { kind: "conflict"; status: 409; message: string; view: GrinderFormView }
  | { kind: "not_found" };

export type RemoveResult =
  { kind: "deleted" } | { kind: "refused"; status: 409; message: string } | { kind: "not_found" };

export const CONFLICT_MESSAGE =
  "This grinder changed since you opened it. Nothing was saved. Reload to see the latest version and apply your edit again.";
export const HAS_BREWS_MESSAGE =
  "This grinder is used by brews, so it cannot be deleted. Change it instead, or keep it for the history.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A malformed id cannot name a grinder; checking here keeps it away from the database cast. */
const isId = (id: string) => UUID.test(id);

const str = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

/** A blank or garbled number is NaN, never 0, so the service reports it. */
const num = (s: string) => (s.trim() === "" ? Number.NaN : Number(s));

export function emptyDraft(): GrinderDraft {
  return {
    version: "",
    name: "",
    settingMin: "1",
    settingMax: "40",
    settingStep: "1",
    settingLabel: "setting",
    notes: "",
    hints: {},
  };
}

function draftFrom(g: Grinder): GrinderDraft {
  return {
    version: g.updatedAt.toISOString(),
    name: g.name,
    settingMin: String(g.settingMin),
    settingMax: String(g.settingMax),
    settingStep: String(g.settingStep),
    settingLabel: g.settingLabel,
    notes: g.notes,
    hints: Object.fromEntries(g.hints.map((h) => [h.methodId, h.rangeNote])),
  };
}

export function parseDraft(form: FormData, methods: Method[]): GrinderDraft {
  return {
    version: str(form, "version"),
    name: str(form, "name"),
    settingMin: str(form, "settingMin"),
    settingMax: str(form, "settingMax"),
    settingStep: str(form, "settingStep"),
    settingLabel: str(form, "settingLabel"),
    notes: str(form, "notes"),
    hints: Object.fromEntries(methods.map((m) => [m.id, str(form, `hint_${m.id}`)])),
  };
}

function toInput(d: GrinderDraft): GrinderInput {
  return {
    name: d.name,
    settingMin: num(d.settingMin),
    settingMax: num(d.settingMax),
    settingStep: num(d.settingStep),
    settingLabel: d.settingLabel,
    notes: d.notes,
    hints: Object.entries(d.hints).map(([methodId, rangeNote]) => ({ methodId, rangeNote })),
  };
}

function previewOf(d: GrinderDraft): string {
  const input = toInput(d);
  const usable =
    Number.isFinite(input.settingMin) &&
    Number.isFinite(input.settingMax) &&
    input.settingMin <= input.settingMax &&
    input.settingStep > 0 &&
    input.settingLabel.trim() !== "";
  return usable ? describeSetting({ ...input, settingLabel: input.settingLabel.trim() }) : "";
}

/** HTTP only: turns forms into service calls and results into views. */
export function createGrinderHandlers(service: GrinderService) {
  const view = (draft: GrinderDraft, methods: Method[], id?: string): GrinderFormView => ({
    id,
    draft,
    methods,
    preview: previewOf(draft),
  });

  return {
    async list(): Promise<GrinderListView> {
      const [grinders, methods] = await Promise.all([service.list(), service.listMethods()]);
      const name = new Map(methods.map((m) => [m.id, m.name]));
      return {
        rows: grinders.map((g) => ({
          id: g.id,
          name: g.name,
          range: describeSetting(g),
          hints: g.hints
            .map((h) => ({
              method: name.get(h.methodId) ?? "Unknown method",
              rangeNote: h.rangeNote,
            }))
            .sort((a, b) => a.method.localeCompare(b.method)),
        })),
      };
    },

    async blank(): Promise<GrinderFormView> {
      return view(emptyDraft(), await service.listMethods());
    },

    async edit(id: string): Promise<GrinderFormView | null> {
      if (!isId(id)) return null;
      const [grinder, methods] = await Promise.all([service.get(id), service.listMethods()]);
      return grinder ? view(draftFrom(grinder), methods, id) : null;
    },

    /** `id` is undefined when creating. */
    async save(id: string | undefined, form: FormData): Promise<SaveResult> {
      if (id !== undefined && !isId(id)) return { kind: "not_found" };
      const methods = await service.listMethods();
      const draft = parseDraft(form, methods);
      const input = toInput(draft);
      if (id === undefined) {
        const res = await service.create(input);
        if (res.ok) return { kind: "saved", id: res.grinder.id };
        if ("errors" in res) {
          return { kind: "invalid", status: 422, errors: res.errors, view: view(draft, methods) };
        }
        return { kind: "not_found" };
      }
      const openedAt = new Date(draft.version);
      if (Number.isNaN(openedAt.getTime())) {
        return {
          kind: "conflict",
          status: 409,
          message: CONFLICT_MESSAGE,
          view: view(draft, methods, id),
        };
      }
      const res = await service.update(id, input, openedAt);
      if (res.ok) return { kind: "saved", id: res.grinder.id };
      if ("errors" in res) {
        return { kind: "invalid", status: 422, errors: res.errors, view: view(draft, methods, id) };
      }
      if ("conflict" in res) {
        return {
          kind: "conflict",
          status: 409,
          message: CONFLICT_MESSAGE,
          view: view(draft, methods, id),
        };
      }
      return { kind: "not_found" };
    },

    async remove(id: string): Promise<RemoveResult> {
      if (!isId(id)) return { kind: "not_found" };
      const res = await service.remove(id);
      if (res === "deleted") return { kind: "deleted" };
      if (res === "has_brews") return { kind: "refused", status: 409, message: HAS_BREWS_MESSAGE };
      return { kind: "not_found" };
    },
  };
}

export type GrinderHandlers = ReturnType<typeof createGrinderHandlers>;
