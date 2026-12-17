import { describe, expect, it } from "vitest";
import { createPublicSiteService } from "../services/public-site";
import { createMemoryStores } from "../store/memory";
import { bagInput } from "../store/stores.contract";
import { createPublicSiteHandlers } from "./public-site";

async function setup() {
  const stores = createMemoryStores();
  const handlers = createPublicSiteHandlers(createPublicSiteService(stores), "https://brew.test");
  return { stores, handlers };
}

describe("public site handlers", () => {
  it("robots.txt disallows /admin and points to the sitemap", async () => {
    const { handlers } = await setup();
    const res = handlers.robots();
    expect(res.headers.get("content-type")).toContain("text/plain");
    const body = await res.text();
    expect(body).toContain("Disallow: /admin");
    expect(body).toContain("Sitemap: https://brew.test/sitemap.xml");
  });

  it("sitemap lists public pages and every bag, never /admin", async () => {
    const { stores, handlers } = await setup();
    const bag = await stores.bags.create(bagInput());
    const res = await handlers.sitemap();
    expect(res.headers.get("content-type")).toContain("application/xml");
    const body = await res.text();
    expect(body).toContain("<loc>https://brew.test/</loc>");
    expect(body).toContain("<loc>https://brew.test/coffees</loc>");
    expect(body).toContain(`<loc>https://brew.test/coffees/${bag.id}</loc>`);
    expect(body).not.toContain("/admin");
  });

  it("returns null detail for an unknown id", async () => {
    const { handlers } = await setup();
    expect(await handlers.coffee("00000000-0000-4000-8000-0000000000ff")).toBeNull();
  });

  it("describes a bag for search engines in plain text", async () => {
    const { handlers } = await setup();
    expect(
      handlers.bagDescription({
        id: "x",
        roaster: "Nomad",
        name: "Guji",
        origin: "Ethiopia",
        process: "Washed",
        variety: "",
        roastDate: null,
        status: "open",
        notes: "",
      }),
    ).toBe("Guji by Nomad. Ethiopia, Washed.");
  });
});
