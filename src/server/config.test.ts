import { describe, expect, it } from "vitest";
import { loadConfig, loadDatabaseUrl, MIN_SESSION_SECRET_LENGTH } from "./config";

const valid = {
  DATABASE_URL: "postgres://x",
  BASE_URL: "http://localhost:4321/",
  SESSION_SECRET: "s".repeat(MIN_SESSION_SECRET_LENGTH),
};

describe("loadConfig", () => {
  it("reads the settings and trims the trailing slash of BASE_URL", () => {
    expect(loadConfig(valid)).toEqual({
      databaseUrl: "postgres://x",
      baseUrl: "http://localhost:4321",
      sessionSecret: valid.SESSION_SECRET,
    });
  });

  it("names every missing variable", () => {
    expect(() => loadConfig({ DATABASE_URL: "postgres://x" })).toThrow(/BASE_URL, SESSION_SECRET/);
  });

  it("rejects a short session secret", () => {
    expect(() => loadConfig({ ...valid, SESSION_SECRET: "short" })).toThrow(/SESSION_SECRET/);
  });
});

describe("loadDatabaseUrl", () => {
  it("names DATABASE_URL when missing", () => {
    expect(() => loadDatabaseUrl({})).toThrow(/DATABASE_URL/);
  });
});
