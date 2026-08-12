import { describe, expect, it } from "vitest";
import {
  calculateChange,
  calculateExpectedCash,
  calculateService,
  quoteFromPrices,
} from "../src/shared/calculations";
import { formatReceiptDate } from "../src/shared/format";

describe("integer money calculations", () => {
  it("calculates and rounds service without floating point money storage", () => {
    expect(calculateService(19_999, 1_000)).toBe(2_000);
  });
  it("preserves price inputs in a quote", () => {
    const quote = quoteFromPrices(
      [{ productId: "a", quantity: 3 }],
      new Map([["a", 8_000]]),
      1_000,
    );
    expect(quote).toEqual({
      subtotal: 24_000,
      servicePercentageBasisPoints: 1_000,
      serviceAmount: 2_400,
      total: 26_400,
    });
  });
  it("rejects insufficient tender", () =>
    expect(() => calculateChange(10_000, 9_999)).toThrow(/less than/));
  it("calculates shift cash", () =>
    expect(
      calculateExpectedCash({
        opening: 500_000,
        sales: 3_250_000,
        cashIn: 0,
        refunds: 0,
        cashOut: 100_000,
      }),
    ).toBe(3_650_000));
});

describe("receipt formatting", () => {
  it("formats dates as DD/MM/YY HH:MM", () => {
    expect(formatReceiptDate(new Date(2026, 7, 11, 14, 5))).toBe(
      "11/08/26 14:05",
    );
  });
});
