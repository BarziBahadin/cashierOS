import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { AppDatabase } from "../src/main/database/Database";
import { AdminService } from "../src/main/services/AdminService";
import { SqliteUserRepository } from "../src/main/repositories/SqliteRepositories";
import type { SessionUser } from "../src/shared/domain";

describe("administration transactions", () => {
  let folder: string;
  let appDb: AppDatabase;
  let admin: AdminService;
  let user: SessionUser;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cashieros-admin-"));
    appDb = new AppDatabase(join(folder, "test.db"));
    const db = appDb.connection,
      identity = appDb.identity(),
      userId = randomUUID(),
      stamp = new Date().toISOString(),
      role = db.prepare("SELECT id FROM roles WHERE name='ADMIN'").get() as {
        id: string;
      };
    db.prepare(
      "INSERT INTO users(id,role_id,username,display_name,password_hash,created_at,updated_at,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?)",
    ).run(
      userId,
      role.id,
      "admin",
      "Admin",
      "hash",
      stamp,
      stamp,
      identity.deviceId,
      identity.branchId,
    );
    user = {
      id: userId,
      username: "admin",
      displayName: "Admin",
      role: "ADMIN",
      permissions: [],
    };
    admin = new AdminService(db, identity);
  });
  afterEach(() => {
    appDb.close();
    rmSync(folder, { recursive: true, force: true });
  });
  it("posts purchase stock and finance atomically then reconciles a shift", () => {
    const itemId = admin.saveInventory(
      {
        name: "Milk",
        unit: "liter",
        baseUnit: "ml",
        minimumQuantityBase: 1000,
        purchaseCost: 0,
        active: true,
      },
      user,
    );
    const purchaseId = admin.createPurchase(
      {
        supplierName: "Supplier",
        purchasedAt: new Date().toISOString(),
        items: [
          { inventoryItemId: itemId, quantityBase: 20_000, lineTotal: 40_000 },
        ],
      },
      user,
    );
    expect(purchaseId).toBeTruthy();
    expect(admin.inventory()[0]!.currentQuantityBase).toBe(20_000);
    expect(admin.movements()[0]!.movementType).toBe("PURCHASE");
    expect(
      admin.accounting({
        from: "2000-01-01T00:00:00.000Z",
        toExclusive: "2100-01-01T00:00:00.000Z",
      }).purchases,
    ).toBe(40_000);
    const shiftId = randomUUID(),
      stamp = new Date().toISOString(),
      identity = appDb.identity();
    appDb.connection
      .prepare(
        "INSERT INTO cashier_shifts(id,cashier_id,status,opened_at,opening_cash,device_id,branch_id) VALUES(?,?,'OPEN',?,?,?,?)",
      )
      .run(
        shiftId,
        user.id,
        stamp,
        100_000,
        identity.deviceId,
        identity.branchId,
      );
    admin.createCashEntry(
      { type: "CASH_IN", amount: 10_000, description: "Float", shiftId },
      user,
    );
    admin.createCashEntry(
      { type: "CASH_OUT", amount: 5_000, description: "Petty cash", shiftId },
      user,
    );
    admin.closeShift({ shiftId, actualCash: 105_000 }, user);
    const shift = admin.shifts()[0]!;
    expect(shift.expectedCash).toBe(105_000);
    expect(shift.difference).toBe(0);
  });
  it("saves recipes, settings, printer configuration and auditable adjustments", () => {
    const itemId = admin.saveInventory(
      {
        name: "Bread",
        unit: "piece",
        baseUnit: "piece",
        minimumQuantityBase: 5,
        purchaseCost: 500,
        active: true,
      },
      user,
    );
    const categoryId = randomUUID(),
      productId = randomUUID(),
      stamp = new Date().toISOString(),
      identity = appDb.identity();
    appDb.connection
      .prepare(
        "INSERT INTO categories(id,name,display_order,active,created_at,updated_at,created_by,updated_by,device_id,branch_id) VALUES(?,?,0,1,?,?,?,?,?,?)",
      )
      .run(
        categoryId,
        "Meals",
        stamp,
        stamp,
        user.id,
        user.id,
        identity.deviceId,
        identity.branchId,
      );
    appDb.connection
      .prepare(
        "INSERT INTO products(id,category_id,name,price,destination,active,available,created_at,updated_at,created_by,updated_by,device_id,branch_id) VALUES(?,?,?,?,'KITCHEN',1,1,?,?,?,?,?,?)",
      )
      .run(
        productId,
        categoryId,
        "Sandwich",
        3000,
        stamp,
        stamp,
        user.id,
        user.id,
        identity.deviceId,
        identity.branchId,
      );
    admin.saveRecipe(
      productId,
      [{ inventoryItemId: itemId, quantityBase: 2 }],
      user,
    );
    expect(admin.recipe(productId)[0]!.quantityBase).toBe(2);
    expect(() => admin.deleteInventory(itemId, user)).toThrow(/recipes/);
    admin.adjustInventory(
      { itemId, quantityBase: 10, type: "MANUAL_IN", note: "Opening count" },
      user,
    );
    expect(admin.inventory()[0]!.currentQuantityBase).toBe(10);
    admin.updateSetting("restaurant.name", "Test Restaurant", user);
    expect(admin.settings()["restaurant.name"]).toBe("Test Restaurant");
    admin.savePrinter(
      {
        name: "Kitchen LAN",
        printerType: "KITCHEN",
        connectionType: "TCP",
        connectionJson: '{"host":"127.0.0.1","port":9100}',
        active: true,
      },
      user,
    );
    expect(admin.printers()[0]!.printerType).toBe("KITCHEN");
    admin.setUserPermission(user.id, "settings.manage", false, user);
    expect(
      new SqliteUserRepository(appDb.connection, identity).permissions(user.id),
    ).not.toContain("settings.manage");
    expect(admin.logs("audit").length).toBeGreaterThanOrEqual(6);
  });
  it("allows stock adjustments for inactive inventory items", () => {
    const itemId = admin.saveInventory(
      {
        name: "Seasonal syrup",
        unit: "bottle",
        baseUnit: "piece",
        minimumQuantityBase: 1,
        purchaseCost: 2_000,
        active: false,
      },
      user,
    );

    admin.adjustInventory(
      {
        itemId,
        quantityBase: 4,
        type: "MANUAL_IN",
        note: "Opening count",
      },
      user,
    );

    const item = admin.inventory().find((row) => row.id === itemId);
    expect(item).toMatchObject({ active: false, currentQuantityBase: 4 });
    expect(() => admin.deleteInventory(itemId, user)).toThrow(/stock to zero/);
    expect(admin.movements()[0]).toMatchObject({
      movementType: "MANUAL_IN",
      beforeQuantityBase: 0,
      afterQuantityBase: 4,
    });
  });
  it("soft-deletes an unused zero-stock inventory item", () => {
    const itemId = admin.saveInventory(
      {
        name: "Old packaging",
        unit: "piece",
        baseUnit: "piece",
        minimumQuantityBase: 0,
        purchaseCost: 0,
        active: true,
      },
      user,
    );

    admin.deleteInventory(itemId, user);

    expect(admin.inventory()).toHaveLength(0);
    expect(admin.logs("audit")[0]).toMatchObject({
      event: "INVENTORY_ITEM_DELETED",
      entityId: itemId,
    });
  });
  it("deletes a printer without losing its historical print-job linkability", () => {
    const printerId = admin.savePrinter(
      {
        name: "Receipt printer",
        printerType: "CASHIER",
        connectionType: "WINDOWS",
        connectionJson: JSON.stringify({ systemName: "Receipt" }),
        active: true,
      },
      user,
    );

    admin.deletePrinter(printerId, user);

    expect(admin.printers()).toHaveLength(0);
    expect(admin.logs("audit")[0]).toMatchObject({
      event: "PRINTER_DELETED",
      entityId: printerId,
    });
  });
  it("clears test transactions while preserving setup data", () => {
    const itemId = admin.saveInventory(
      {
        name: "Test stock",
        unit: "piece",
        baseUnit: "piece",
        minimumQuantityBase: 0,
        purchaseCost: 100,
        active: true,
      },
      user,
    );
    admin.createPurchase(
      {
        purchasedAt: new Date().toISOString(),
        items: [{ inventoryItemId: itemId, quantityBase: 5, lineTotal: 500 }],
      },
      user,
    );
    const shiftId = randomUUID();
    const identity = appDb.identity();
    appDb.connection
      .prepare(
        "INSERT INTO cashier_shifts(id,cashier_id,status,opened_at,opening_cash,device_id,branch_id) VALUES(?,?,'OPEN',?,0,?,?)",
      )
      .run(
        shiftId,
        user.id,
        new Date().toISOString(),
        identity.deviceId,
        identity.branchId,
      );

    admin.resetTransactionalData(user);

    expect(admin.purchases()).toHaveLength(0);
    expect(admin.shifts()).toHaveLength(0);
    expect(admin.inventory()).toMatchObject([
      { id: itemId, currentQuantityBase: 0 },
    ]);
    expect(
      appDb.connection.prepare("SELECT count(*) count FROM users").get(),
    ).toMatchObject({ count: 1 });
    expect(admin.logs("audit")).toMatchObject([
      { event: "TRANSACTIONAL_DATA_RESET" },
    ]);
  });
});
