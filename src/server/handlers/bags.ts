import type { BagFieldErrors, BagService } from "../services/bags";
import { daysOffRoastLabel } from "../services/days-off-roast";
import type { Bag, BagInput, Brew } from "../store/types";

export type BagRow = { bag: Bag; daysLabel: string };

export type BagFormOutcome =
  | { kind: "redirect"; location: string }
  | { kind: "invalid"; errors: BagFieldErrors; values: BagInput }
  | { kind: "not_found" };

type FormLike = { get(name: string): unknown };

const text = (form: FormLike, name: string) => {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
};

export function parseBagForm(form: FormLike): BagInput {
  return {
    roaster: text(form, "roaster"),
    name: text(form, "name"),
    origin: text(form, "origin"),
    process: text(form, "process"),
    variety: text(form, "variety"),
    roastDate: text(form, "roastDate").trim() || null,
    // An unknown value is passed on so the service can reject it.
    status: (text(form, "status") || "open") as BagInput["status"],
    notes: text(form, "notes"),
  };
}

/** HTTP only: turns requests into service calls and results into view data. */
export function createBagHandlers(service: BagService, now: () => Date = () => new Date()) {
  const row = (bag: Bag): BagRow => ({ bag, daysLabel: daysOffRoastLabel(bag.roastDate, now()) });
  const location = (id: string) => `/admin/bags/${id}`;

  async function readForm(request: Request): Promise<BagInput> {
    const form = await request.formData().catch(() => null);
    return parseBagForm(form ?? new FormData());
  }

  return {
    async list(): Promise<{ open: BagRow[]; finished: BagRow[] }> {
      const all = (await service.list()).map(row);
      return {
        open: all.filter((r) => r.bag.status === "open"),
        finished: all.filter((r) => r.bag.status !== "open"),
      };
    },

    async detail(id: string): Promise<(BagRow & { brews: Brew[] }) | null> {
      const found = await service.detail(id);
      return found ? { ...row(found.bag), brews: found.brews } : null;
    },

    async create(request: Request): Promise<BagFormOutcome> {
      const values = await readForm(request);
      const res = await service.create(values);
      if (res.ok) return { kind: "redirect", location: location(res.bag.id) };
      return "errors" in res
        ? { kind: "invalid", errors: res.errors, values }
        : { kind: "not_found" };
    },

    async update(id: string, request: Request): Promise<BagFormOutcome> {
      const values = await readForm(request);
      const res = await service.update(id, values);
      if (res.ok) return { kind: "redirect", location: location(res.bag.id) };
      return "errors" in res
        ? { kind: "invalid", errors: res.errors, values }
        : { kind: "not_found" };
    },

    async finish(id: string): Promise<BagFormOutcome> {
      const res = await service.finish(id);
      return res.ok ? { kind: "redirect", location: location(id) } : { kind: "not_found" };
    },

    async reopen(id: string): Promise<BagFormOutcome> {
      const res = await service.reopen(id);
      return res.ok ? { kind: "redirect", location: location(id) } : { kind: "not_found" };
    },
  };
}

export type BagHandlers = ReturnType<typeof createBagHandlers>;
