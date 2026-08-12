import type { CartLine, SaleQuote } from "./domain";

export function assertMoney(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error(`${name} must be a non-negative integer`);
}

export function calculateService(
  subtotal: number,
  basisPoints: number,
): number {
  assertMoney(subtotal, "subtotal");
  if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > 10_000)
    throw new Error("Invalid service percentage");
  const result = (BigInt(subtotal) * BigInt(basisPoints) + 5_000n) / 10_000n;
  const amount = Number(result);
  assertMoney(amount, "service amount");
  return amount;
}

export function quoteFromPrices(
  items: CartLine[],
  prices: ReadonlyMap<string, number>,
  serviceBasisPoints: number,
): SaleQuote {
  if (items.length === 0) throw new Error("Cart is empty");
  const subtotal = items.reduce((sum, line) => {
    if (
      !Number.isSafeInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > 999
    )
      throw new Error("Invalid quantity");
    const price = prices.get(line.productId);
    if (price === undefined) throw new Error("Product not found");
    assertMoney(price, "price");
    const lineTotal = price * line.quantity;
    if (!Number.isSafeInteger(lineTotal))
      throw new Error("Line total exceeds safe money range");
    const next = sum + lineTotal;
    if (!Number.isSafeInteger(next))
      throw new Error("Subtotal exceeds safe money range");
    return next;
  }, 0);
  assertMoney(subtotal, "subtotal");
  const serviceAmount = calculateService(subtotal, serviceBasisPoints);
  const total = subtotal + serviceAmount;
  assertMoney(total, "total");
  return {
    subtotal,
    servicePercentageBasisPoints: serviceBasisPoints,
    serviceAmount,
    total,
  };
}

export function calculateChange(total: number, received: number): number {
  assertMoney(total, "total");
  assertMoney(received, "cash received");
  if (received < total) throw new Error("Cash received is less than total");
  return received - total;
}

export function calculateExpectedCash(input: {
  opening: number;
  sales: number;
  cashIn: number;
  refunds: number;
  cashOut: number;
}): number {
  Object.entries(input).forEach(([key, value]) => assertMoney(value, key));
  return (
    input.opening + input.sales + input.cashIn - input.refunds - input.cashOut
  );
}
