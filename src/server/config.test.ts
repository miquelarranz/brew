import { describe, expect, it } from "vitest";
import {
  accessRequestHref,
  loadConfig,
  loadDatabaseUrl,
  MIN_SESSION_SECRET_LENGTH,
} from "./config";

const valid = {
  DATABASE_URL: "postgres://x",
  BASE_URL: "http://localhost:4321/",
  SESSION_SECRET: "s".repeat(MIN_SESSION_SECRET_LENGTH),
  ADMIN_USERNAME: "miquel",
  ADMIN_PASSWORD_HASH: "scrypt:1:2:3:a:b",
};

describe("loadConfig", () => {
  it("reads the settings and trims the trailing slash of BASE_URL", () => {
    expect(loadConfig(valid)).toEqual({
      databaseUrl: "postgres://x",
      baseUrl: "http://localhost:4321",
      sessionSecret: valid.SESSION_SECRET,
      adminUsername: "miquel",
      adminPasswordHash: "scrypt:1:2:3:a:b",
    });
  });

  it("names every missing variable", () => {
    expect(() => loadConfig({ DATABASE_URL: "postgres://x" })).toThrow(/BASE_URL, SESSION_SECRET/);
  });

  it.each(["ADMIN_USERNAME", "ADMIN_PASSWORD_HASH", "SESSION_SECRET"])(
    "names %s when missing",
    (name) => {
      const env: Record<string, string | undefined> = { ...valid, [name]: undefined };
      expect(() => loadConfig(env)).toThrow(new RegExp(name));
    },
  );

  it("rejects a short session secret", () => {
    expect(() => loadConfig({ ...valid, SESSION_SECRET: "short" })).toThrow(/SESSION_SECRET/);
  });
});

describe("loadDatabaseUrl", () => {
  it("names DATABASE_URL when missing", () => {
    expect(() => loadDatabaseUrl({})).toThrow(/DATABASE_URL/);
  });
});

describe("access request", () => {
  it("reads the optional ACCESS_REQUEST_EMAIL", () => {
    expect(loadConfig(valid).accessRequestEmail).toBeUndefined();
    expect(
      loadConfig({ ...valid, ACCESS_REQUEST_EMAIL: " me@example.com " }).accessRequestEmail,
    ).toBe("me@example.com");
  });

  it("builds a mailto link with a subject", () => {
    expect(accessRequestHref("me@example.com")).toBe(
      "mailto:me@example.com?subject=Brew%20access%20request",
    );
  });

  it.each([undefined, "", "  ", "not-an-email", "a@b.c?bcc=x@y.z"])("gives no link for %j", (v) => {
    expect(accessRequestHref(v)).toBeUndefined();
  });
});
