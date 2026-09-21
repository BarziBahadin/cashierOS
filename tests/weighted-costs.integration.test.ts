import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { AppDatabase } from "../src/main/database/Database";
import {
  SqliteMenuRepository,
  SqliteUserRepository,
} from "../src/main/repositories/SqliteRepositories";
import { OrderService } from "../src/main/services/OrderService";
import { AdminService } from "../src/main/services/AdminService";
import { ShiftService } from "../src/main/services/ShiftService";
import { lineAmount } from "../src/shared/calculations";
import type { Product, SessionUser } from "../src/shared/domain";

const range = {
  from: "2000-01-01T00:00:00.000Z",
  toExclusive: "2100-01-01T00:00:00.000Z",
};
describe("weighed sales and drawer cost review", () => {
  let app: AppDatabase;
  let menu: SqliteMenuRepository;
  let orders: OrderService;
  let admin: AdminService;
  let drawers: ShiftService;
  let user: SessionUser;
  let fish: Product;
  let shiftId: string;
  beforeEach(() => {
    app = new AppDatabase(":memory:");
    const db = app.connection,
      identity = app.identity();
    const users = new SqliteUserRepository(db, identity);
    const id = users.createFirstAdmin({
      username: "test",
      displayName: "Test",
      passwordHash: "unused",
    });
    user = {
      id,
      username: "test",
      displayName: "Test",
      role: "ADMIN",
      permissions: [],
    };
    menu = new SqliteMenuRepository(db, identity);
    orders = new OrderService(db, menu, identity);
    admin = new AdminService(db, identity);
    drawers = new ShiftService(db, identity);
    db.prepare("UPDATE settings SET value_json=? WHERE key='service'").run(
      JSON.stringify({ enabled: false, basisPoints: 0 }),
    );
    const categoryId = menu.saveCategory(
      { name: "Fish", nameAr: null, displayOrder: 0, active: true },
      id,
    );
    const productId = menu.saveProduct(
      {
        categoryId,
        name: "Fresh fish",
        nameAr: null,
        nameKu: null,
        price: 6000,
        purchaseCost: 4000,
        saleUnit: "kg",
        destination: "KITCHEN",
        displayOrder: 0,
        active: true,
        available: true,
      },
      id,
    );
    fish = menu.productsByIds([productId])[0]!;
    shiftId = drawers.open(user, 10000).id;
  });
  afterEach(() => app.close());
  function sell(quantity = 1.25, productId = fish.id) {
    const items = [{ productId, quantity }];
    return orders.complete(
      {
        operationId: randomUUID(),
        shiftId,
        items,
        cashReceived: orders.quote(items).total,
      },
      user,
    );
  }
  it("records gram precision, integer IQD totals and receipt units; rejects fractional pieces", () => {
    const sale = sell(0.333);
    expect(sale.total).toBe(1998);
    expect(
      app.connection
        .prepare(
          "SELECT quantity,line_total,cost_total,sale_unit FROM order_items",
        )
        .get(),
    ).toEqual({
      quantity: 0.333,
      line_total: 1998,
      cost_total: 1332,
      sale_unit: "kg",
    });
    expect(admin.reprintOrder(sale.id, user).items[0]).toMatchObject({
      quantity: 0.333,
      saleUnit: "kg",
    });
    const fixedId = menu.saveProduct(
      { ...fish, id: randomUUID(), saleUnit: "piece" },
      user.id,
    );
    expect(() => sell(0.5, fixedId)).toThrow(/whole pieces/);
    for (const quantity of [0, -1, 1.2345, Infinity, NaN, 1000])
      expect(() => orders.quote([{ productId: fish.id, quantity }])).toThrow(
        /quantity/,
      );
    expect(lineAmount(3501, 0.5)).toBe(1751);
    expect(lineAmount(6000, 1.001)).toBe(6006);
  });
  it("applies reviewed costs only to the selected drawer, preserving closed history and excluding transfers from profit", () => {
    sell();
    admin.createCashEntry(
      { type: "EXPENSE", amount: 500, description: "Ice", shiftId },
      user,
    );
    admin.createCashEntry(
      { type: "CASH_IN", amount: 2000, description: "Float", shiftId },
      user,
    );
    expect(admin.shiftCosts(shiftId, user)[0]).toMatchObject({
      quantity: 1.25,
      purchaseCost: 4000,
      sellingPrice: 6000,
    });
    admin.closeShift(
      {
        shiftId,
        actualCash: 19000,
        costs: [{ productId: fish.id, purchaseCost: 3500 }],
      },
      user,
    );
    expect(admin.shifts()[0]).toMatchObject({
      expectedCash: 19000,
      difference: 0,
    });
    expect(admin.report(range).profitability).toMatchObject({
      cost: 4375,
      expenses: 500,
      grossProfit: 3125,
      netProfit: 2625,
      missingCosts: 0,
    });
    expect(() =>
      admin.closeShift(
        {
          shiftId,
          actualCash: 0,
          costs: [{ productId: fish.id, purchaseCost: 1 }],
        },
        user,
      ),
    ).toThrow(/Open shift/);
    shiftId = drawers.open(user, 0).id;
    sell(1);
    admin.closeShift(
      {
        shiftId,
        actualCash: 6000,
        costs: [{ productId: fish.id, purchaseCost: 4500 }],
      },
      user,
    );
    expect(
      app.connection
        .prepare("SELECT cost_total FROM order_items ORDER BY rowid")
        .all(),
    ).toEqual([{ cost_total: 4375 }, { cost_total: 4500 }]);
    expect(menu.productsByIds([fish.id])[0]!.purchaseCost).toBe(4500);
    expect(admin.report(range).profitability.netProfit).toBe(4125);
  });
  it("leaves unknown historical costs incomplete and preserves snapshots when costs are skipped", () => {
    menu.saveProduct({ ...fish, purchaseCost: null }, user.id);
    sell();
    expect(admin.report(range).profitability).toMatchObject({
      missingCosts: 1,
      grossProfit: null,
      netProfit: null,
      roi: null,
    });
    menu.saveProduct({ ...fish, purchaseCost: 4500 }, user.id);
    expect(admin.report(range).profitability.grossProfit).toBeNull();
    admin.closeShift({ shiftId, actualCash: 17500 }, user);
    expect(admin.report(range).profitability.grossProfit).toBeNull();
  });
  it("keeps kilograms and pieces separate in category totals", () => {
    sell(1.25);
    const fixedId = menu.saveProduct(
      { ...fish, id: randomUUID(), name: "Whole item", saleUnit: "piece" },
      user.id,
    );
    sell(2, fixedId);
    const categories = admin.report(range).categories;
    expect(categories).toHaveLength(2);
    expect(categories.find((x) => x.saleUnit === "kg")?.quantity).toBe(1.25);
    expect(categories.find((x) => x.saleUnit === "piece")?.quantity).toBe(2);
  });
  it("rolls back invalid reviews and checks drawer ownership", () => {
    sell();
    expect(() =>
      admin.closeShift(
        {
          shiftId,
          actualCash: 0,
          costs: [
            { productId: fish.id, purchaseCost: 3500 },
            { productId: randomUUID(), purchaseCost: 100 },
          ],
        },
        user,
      ),
    ).toThrow(/not sold/);
    expect(admin.report(range).profitability.cost).toBe(5000);
    expect(menu.productsByIds([fish.id])[0]!.purchaseCost).toBe(4000);
    expect(admin.shifts()[0]!.status).toBe("OPEN");
    const other: SessionUser = { ...user, id: randomUUID(), role: "CASHIER" };
    expect(() => admin.shiftCosts(shiftId, other)).toThrow(/Permission/);
    expect(() => admin.closeShift({ shiftId, actualCash: 0 }, other)).toThrow(
      /Permission/,
    );
    expect(() =>
      menu.saveProduct({ ...fish, saleUnit: "piece" }, user.id),
    ).toThrow(/Close all cash drawers/);
  });
  it("deducts and restores weighed stock and removes voided sales from profit", () => {
    const itemId = admin.saveInventory(
      {
        name: "Fish stock",
        unit: "kg",
        baseUnit: "mg",
        minimumQuantityBase: 0,
        purchaseCost: 4000,
        active: true,
      },
      user,
    );
    admin.adjustInventory(
      { itemId, quantityBase: 2000000, type: "MANUAL_IN", note: "Delivery" },
      user,
    );
    admin.saveRecipe(
      fish.id,
      [{ inventoryItemId: itemId, quantityBase: 1000000 }],
      user,
    );
    const sale = sell(1.001);
    expect(admin.inventory()[0]!.currentQuantityBase).toBe(999000);
    admin.voidOrder(sale.id, "Return", user);
    expect(admin.inventory()[0]!.currentQuantityBase).toBe(2000000);
    expect(admin.report(range).summary).toMatchObject({
      orders: 0,
      sales: 0,
      averageOrder: 0,
    });
    expect(admin.report(range).profitability).toMatchObject({
      cost: 0,
      grossProfit: 0,
      netProfit: 0,
      roi: null,
    });
    admin.closeShift({ shiftId, actualCash: 10000 }, user);
    expect(admin.shifts()[0]!.difference).toBe(0);
  });
  it("reports all sales even when the order detail list reaches its 1000 row limit", () => {
    app.connection.transaction(() => {
      for (let i = 0; i < 1001; i++) sell(1);
    })();
    const report = admin.report(range);
    expect(report.orders).toHaveLength(1000);
    expect(report.summary.orders).toBe(1001);
    expect(report.summary.sales).toBe(6006000);
    expect(report.profitability.grossProfit).toBe(2002000);
  });
});
