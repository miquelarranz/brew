import type { BagStore } from "../store/bag-store";
import type { BrewStore } from "../store/brew-store";
import type { Bag, BagInput, Brew } from "../store/types";
import { todayInMadrid } from "./days-off-roast";

export type BagFieldErrors = Partial<Record<keyof BagInput, string>>;

export type BagResult =
  { ok: true; bag: Bag } | { ok: false; errors: BagFieldErrors } | { ok: false; notFound: true };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(iso: string): boolean {
  if (!ISO_DATE.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

/** Business rules for bags. No HTTP or SQL. Only the name is required. */
export function createBagService(
  stores: { bags: BagStore; brews: BrewStore },
  now: () => Date = () => new Date(),
) {
  function clean(input: BagInput): { value: BagInput; errors: BagFieldErrors } {
    const value: BagInput = {
      ...input,
      roaster: input.roaster.trim(),
      name: input.name.trim(),
      origin: input.origin.trim(),
      process: input.process.trim(),
      variety: input.variety.trim(),
      notes: input.notes.trim(),
      roastDate: input.roastDate?.trim() || null,
    };
    const errors: BagFieldErrors = {};
    if (!value.name) errors.name = "Name is required.";
    if (value.status !== "open" && value.status !== "finished") {
      errors.status = "Status must be open or finished.";
    }
    if (value.roastDate !== null) {
      if (!isRealDate(value.roastDate)) errors.roastDate = "Roast date must be a valid date.";
      else if (value.roastDate > todayInMadrid(now())) {
        errors.roastDate = "Roast date cannot be in the future.";
      }
    }
    return { value, errors };
  }

  async function setStatus(id: string, status: BagInput["status"]): Promise<BagResult> {
    if (!UUID.test(id)) return { ok: false, notFound: true };
    const found = await stores.bags.get(id);
    if (!found) return { ok: false, notFound: true };
    const { id: _id, createdAt: _createdAt, ...rest } = found;
    const bag = await stores.bags.update(id, { ...rest, status });
    return bag ? { ok: true, bag } : { ok: false, notFound: true };
  }

  return {
    async create(input: BagInput): Promise<BagResult> {
      const { value, errors } = clean(input);
      if (Object.keys(errors).length > 0) return { ok: false, errors };
      return { ok: true, bag: await stores.bags.create(value) };
    },
    async update(id: string, input: BagInput): Promise<BagResult> {
      if (!UUID.test(id) || !(await stores.bags.get(id))) return { ok: false, notFound: true };
      const { value, errors } = clean(input);
      if (Object.keys(errors).length > 0) return { ok: false, errors };
      const bag = await stores.bags.update(id, value);
      return bag ? { ok: true, bag } : { ok: false, notFound: true };
    },
    finish: (id: string) => setStatus(id, "finished"),
    reopen: (id: string) => setStatus(id, "open"),
    get: async (id: string) => (UUID.test(id) ? stores.bags.get(id) : null),
    /** Open bags first, then finished; newest first inside each group. */
    async list(): Promise<Bag[]> {
      const all = await stores.bags.list();
      return [...all.filter((b) => b.status === "open"), ...all.filter((b) => b.status !== "open")];
    },
    async listOpen(): Promise<Bag[]> {
      return (await stores.bags.list()).filter((b) => b.status === "open");
    },
    async detail(id: string): Promise<{ bag: Bag; brews: Brew[] } | null> {
      const bag = UUID.test(id) ? await stores.bags.get(id) : null;
      if (!bag) return null;
      return { bag, brews: await stores.brews.list({ bagId: id }) };
    },
  };
}

export type BagService = ReturnType<typeof createBagService>;
