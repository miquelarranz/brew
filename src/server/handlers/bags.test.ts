import { describe, expect, it } from "vitest";
import { createBagService } from "../services/bags";
import { createMemoryStores } from "../store/memory";
import { createBagHandlers, parseBagForm } from "./bags";

const NOW = new Date("2026-12-16T12:00:00Z");

function setup() {
  const stores = createMemoryStores();
  const handlers = createBagHandlers(
    createBagService(stores, () => NOW),
    () => NOW,
  );
  return { stores, handlers };
}
const post = (fields: Record<string, string>) =>
  new Request("https://x.test/admin/bags/new", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });

describe("parseBagForm", () => {
  it("defaults everything but reads what is sent", () => {
    const form = new URLSearchParams({ name: "Guji", roastDate: "" });
    expect(parseBagForm(form)).toMatchObject({ name: "Guji", roastDate: null, status: "open" });
  });
});

describe("bag handlers", () => {
  it("creates a bag from a name only and redirects to its page", async () => {
    const { handlers } = setup();
    const res = await handlers.create(post({ name: "Guji" }));
    expect(res.kind).toBe("redirect");
    if (res.kind === "redirect") expect(res.location).toMatch(/^\/admin\/bags\/[0-9a-f-]+$/);
  });

  it("returns field errors and the submitted values", async () => {
    const { handlers } = setup();
    const res = await handlers.create(post({ name: "Guji", roastDate: "2026-12-30" }));
    expect(res).toMatchObject({
      kind: "invalid",
      errors: { roastDate: "Roast date cannot be in the future." },
      values: { name: "Guji", roastDate: "2026-12-30" },
    });
  });

  it("empty list view", async () => {
    const { handlers } = setup();
    expect(await handlers.list()).toEqual({ open: [], finished: [] });
  });

  it("list shows days off roast, open before finished", async () => {
    const { handlers } = setup();
    await handlers.create(post({ name: "Old", status: "finished" }));
    await handlers.create(post({ name: "New", roastDate: "2026-12-06" }));
    const view = await handlers.list();
    expect(view.open.map((b) => [b.bag.name, b.daysLabel])).toEqual([["New", "10 days off roast"]]);
    expect(view.finished.map((b) => [b.bag.name, b.daysLabel])).toEqual([["Old", ""]]);
  });

  it("finish moves a bag out of the open list and keeps it reachable", async () => {
    const { handlers } = setup();
    const created = await handlers.create(post({ name: "Guji" }));
    if (created.kind !== "redirect") throw new Error("setup");
    const id = created.location.split("/").pop() as string;
    const done = await handlers.finish(id);
    expect(done).toEqual({ kind: "redirect", location: `/admin/bags/${id}` });
    const view = await handlers.list();
    expect(view.open).toHaveLength(0);
    expect(view.finished).toHaveLength(1);
    expect((await handlers.detail(id))?.bag.status).toBe("finished");
  });

  it("unknown ids are not found", async () => {
    const { handlers } = setup();
    expect(await handlers.detail("nope")).toBeNull();
    expect(await handlers.finish("nope")).toEqual({ kind: "not_found" });
    expect(await handlers.update("nope", post({ name: "x" }))).toEqual({ kind: "not_found" });
  });

  it("update saves changes and rejects bad ones", async () => {
    const { handlers } = setup();
    const created = await handlers.create(post({ name: "Guji" }));
    if (created.kind !== "redirect") throw new Error("setup");
    const id = created.location.split("/").pop() as string;
    expect((await handlers.update(id, post({ name: "Renamed" }))).kind).toBe("redirect");
    expect((await handlers.detail(id))?.bag.name).toBe("Renamed");
    expect((await handlers.update(id, post({ name: "" }))).kind).toBe("invalid");
  });
});
