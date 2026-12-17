import { describe, expect, it } from "vitest";
import { daysOffRoast, daysOffRoastLabel, todayInMadrid } from "./days-off-roast";

describe("todayInMadrid", () => {
  it("uses the Madrid calendar day, not UTC", () => {
    // 23:30 UTC on 14 Jan is already 15 Jan in Madrid (UTC+1).
    expect(todayInMadrid(new Date("2026-01-14T23:30:00Z"))).toBe("2026-01-15");
    // 22:30 UTC on 14 Jul is already 15 Jul in Madrid (UTC+2).
    expect(todayInMadrid(new Date("2026-07-14T22:30:00Z"))).toBe("2026-07-15");
    expect(todayInMadrid(new Date("2026-01-14T10:00:00Z"))).toBe("2026-01-14");
  });
});

describe("daysOffRoast", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  it("counts whole days", () => {
    expect(daysOffRoast("2026-12-06", now)).toBe(10);
    expect(daysOffRoast("2026-12-16", now)).toBe(0);
  });
  it("is null without a date", () => {
    expect(daysOffRoast(null, now)).toBeNull();
  });
  it("is correct across a DST change", () => {
    expect(daysOffRoast("2026-03-25", new Date("2026-04-01T10:00:00Z"))).toBe(7);
  });
  it("uses Madrid's day near midnight", () => {
    expect(daysOffRoast("2026-12-15", new Date("2026-12-15T23:30:00Z"))).toBe(1);
  });
});

describe("daysOffRoastLabel", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  it("formats", () => {
    expect(daysOffRoastLabel("2026-12-06", now)).toBe("10 days off roast");
    expect(daysOffRoastLabel("2026-12-15", now)).toBe("1 day off roast");
    expect(daysOffRoastLabel("2026-12-16", now)).toBe("0 days off roast");
  });
  it("shows nothing without a date", () => {
    expect(daysOffRoastLabel(null, now)).toBe("");
  });
});
