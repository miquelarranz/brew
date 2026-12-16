import { describe, expect, it } from "vitest";
import { healthHandler } from "./health";

describe("healthHandler", () => {
  it("answers 200 ok", async () => {
    const res = healthHandler();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });
});
