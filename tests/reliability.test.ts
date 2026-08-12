import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { timingSafeHexEqual } from "../src/main/services/BackupIntegrity";
import {
  MAX_PRINT_ATTEMPTS,
  retryDelayMs,
} from "../src/main/services/PrintQueueService";
import { reportRange } from "../src/main/services/ReportDates";

describe("printer retry policy", () => {
  it("backs off and caps without silently abandoning jobs", () => {
    expect(retryDelayMs(1)).toBe(1_000);
    expect(retryDelayMs(MAX_PRINT_ATTEMPTS)).toBe(128_000);
    expect(retryDelayMs(99)).toBe(300_000);
  });
});
describe("backup verification", () => {
  it("requires an exact SHA-256 value", () => {
    const hash = createHash("sha256").update("verified backup").digest("hex");
    expect(timingSafeHexEqual(hash, hash)).toBe(true);
    expect(timingSafeHexEqual(hash, "0".repeat(64))).toBe(false);
    expect(timingSafeHexEqual(hash, "bad")).toBe(false);
  });
});
describe("report filters", () => {
  const now = new Date("2026-08-11T10:42:00.000Z");
  it("creates half-open Today and Yesterday ranges", () => {
    expect(reportRange("TODAY", now)).toEqual({
      from: "2026-08-11T00:00:00.000Z",
      toExclusive: "2026-08-12T00:00:00.000Z",
    });
    expect(reportRange("YESTERDAY", now)).toEqual({
      from: "2026-08-10T00:00:00.000Z",
      toExclusive: "2026-08-11T00:00:00.000Z",
    });
  });
  it("includes both custom dates", () =>
    expect(
      reportRange("CUSTOM", now, { from: "2026-08-01", to: "2026-08-03" }),
    ).toEqual({
      from: "2026-08-01T00:00:00.000Z",
      toExclusive: "2026-08-04T00:00:00.000Z",
    }));
});
