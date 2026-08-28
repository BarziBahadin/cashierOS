import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { AppDatabase } from "../src/main/database/Database";
import { SqliteMenuRepository } from "../src/main/repositories/SqliteRepositories";
import { OrderService } from "../src/main/services/OrderService";
import { AdminService } from "../src/main/services/AdminService";
import type { SessionUser } from "../src/shared/domain";

describe("atomic paid sale", () => {
  let folder: string;
  let appDb: AppDatabase;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cashieros-"));
    appDb = new AppDatabase(join(folder, "test.db"));
  });
  afterEach(() => {
    appDb.close();
    rmSync(folder, { recursive: true, force: true });
  });
  it("commits snapshots, ledgers, stock, audit and print jobs together, and is idempotent", () => {
    const db = appDb.connection;
    const identity = appDb.identity();
    const now = new Date().toISOString();
    const userId = randomUUID();
    const categoryId = randomUUID();
    const productId = randomUUID();
    const inventoryId = randomUUID();
    const recipeId = randomUUID();
    const shiftId = randomUUID();
    const role = db
      .prepare("SELECT id FROM roles WHERE name='ADMIN'")
      .get() as { id: string };
    db.prepare(
      "INSERT INTO users(id,role_id,username,display_name,password_hash,created_at,updated_at,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?)",
    ).run(
      userId,
      role.id,
      "admin",
      "Admin",
      "hash",
      now,
      now,
      identity.deviceId,
      identity.branchId,
    );
    const menu = new SqliteMenuRepository(db, identity);
    menu.saveCategory(
      {
        id: categoryId,
        name: "Burgers",
        nameAr: null,
        displayOrder: 0,
        active: true,
      },
      userId,
    );
    menu.saveProduct(
      {
        id: productId,
        categoryId,
        name: "Chicken Burger",
        nameAr: null,
        nameKu: "برگری مریشک",
        price: 8_000,
        destination: "KITCHEN",
        displayOrder: 0,
        active: true,
        available: true,
      },
      userId,
    );
    db.prepare(
      "INSERT INTO inventory_items(id,name,unit,base_unit,current_quantity_base,created_at,updated_at,created_by,updated_by,device_id,branch_id) VALUES(?,'Chicken','g','mg',?,?,?,?,?,?,?)",
    ).run(
      inventoryId,
      1_000_000,
      now,
      now,
      userId,
      userId,
      identity.deviceId,
      identity.branchId,
    );
    db.prepare(
      "INSERT INTO product_recipes(id,product_id,created_at,updated_at) VALUES(?,?,?,?)",
    ).run(recipeId, productId, now, now);
    db.prepare(
      "INSERT INTO product_recipe_items(id,recipe_id,inventory_item_id,quantity_base) VALUES(?,?,?,?)",
    ).run(randomUUID(), recipeId, inventoryId, 180_000);
    db.prepare(
      "INSERT INTO cashier_shifts(id,cashier_id,status,opened_at,opening_cash,device_id,branch_id) VALUES(?,?,'OPEN',?,?,?,?)",
    ).run(shiftId, userId, now, 500_000, identity.deviceId, identity.branchId);
    const service = new OrderService(db, menu, identity);
    const user: SessionUser = {
      id: userId,
      username: "admin",
      displayName: "Admin",
      role: "ADMIN",
      permissions: ["pos.use"],
    };
    const operationId = randomUUID();
    const sale = service.complete(
      {
        operationId,
        shiftId,
        items: [{ productId, quantity: 3 }],
        cashReceived: 30_000,
      },
      user,
    );
    const retry = service.complete(
      {
        operationId,
        shiftId,
        items: [{ productId, quantity: 3 }],
        cashReceived: 30_000,
      },
      user,
    );
    expect(retry.id).toBe(sale.id);
    expect(sale.total).toBe(26_400);
    expect(
      (
        db
          .prepare(
            "SELECT current_quantity_base value FROM inventory_items WHERE id=?",
          )
          .get(inventoryId) as { value: number }
      ).value,
    ).toBe(460_000);
    expect(
      (
        db.prepare("SELECT count(*) count FROM orders").get() as {
          count: number;
        }
      ).count,
    ).toBe(1);
    expect(
      (
        db
          .prepare("SELECT count(*) count FROM financial_transactions")
          .get() as { count: number }
      ).count,
    ).toBe(2);
    expect(
      (
        db.prepare("SELECT count(*) count FROM print_jobs").get() as {
          count: number;
        }
      ).count,
    ).toBe(2);
    const cashierPayload = JSON.parse(
      (
        db
          .prepare(
            "SELECT payload_json payload FROM print_jobs WHERE printer_type='CASHIER'",
          )
          .get() as { payload: string }
      ).payload,
    ) as {
      createdAt: string;
      items: Array<{ nameKu: string | null }>;
    };
    expect(cashierPayload.createdAt).toBe(sale.createdAt);
    expect(cashierPayload.items[0]!.nameKu).toBe("برگری مریشک");
    menu.saveProduct(
      {
        id: productId,
        categoryId,
        name: "Chicken Burger",
        nameAr: null,
        nameKu: null,
        price: 9_000,
        destination: "KITCHEN",
        displayOrder: 0,
        active: true,
        available: true,
      },
      userId,
    );
    db.prepare(
      "UPDATE settings SET value_json='{\"enabled\":true,\"basisPoints\":1200}' WHERE key='service'",
    ).run();
    const history = db
      .prepare(
        "SELECT oi.unit_price price,o.service_percentage_basis_points service FROM order_items oi JOIN orders o ON o.id=oi.order_id",
      )
      .get() as { price: number; service: number };
    expect(history).toEqual({ price: 8_000, service: 1_000 });
    const admin = new AdminService(db, identity);
    const reprint = admin.reprintOrder(sale.id, user);
    expect(reprint).toMatchObject({
      orderNumber: sale.orderNumber,
      createdAt: sale.createdAt,
      subtotal: 24_000,
      serviceAmount: 2_400,
      total: 26_400,
    });
    expect(reprint.items[0]).toMatchObject({
      name: "Chicken Burger",
      nameKu: "برگری مریشک",
      quantity: 3,
      unitPrice: 8_000,
    });
    expect(
      (
        db.prepare("SELECT count(*) count FROM print_jobs").get() as {
          count: number;
        }
      ).count,
    ).toBe(2);
    expect(admin.logs("audit")[0]).toMatchObject({
      event: "ORDER_REPRINT_PREVIEW_OPENED",
      entityId: sale.id,
    });
    admin.voidOrder(sale.id, "Cashier correction", user);
    expect(
      (
        db.prepare("SELECT status FROM orders WHERE id=?").get(sale.id) as {
          status: string;
        }
      ).status,
    ).toBe("VOIDED");
    expect(
      (
        db
          .prepare(
            "SELECT current_quantity_base value FROM inventory_items WHERE id=?",
          )
          .get(inventoryId) as { value: number }
      ).value,
    ).toBe(1_000_000);
    expect(
      (
        db
          .prepare(
            "SELECT count(*) count FROM financial_transactions WHERE transaction_type='REFUND'",
          )
          .get() as { count: number }
      ).count,
    ).toBe(1);
  });
  it("rolls back every critical record when recipe stock is insufficient", () => {
    const db = appDb.connection;
    const identity = appDb.identity();
    const now = new Date().toISOString();
    const userId = randomUUID();
    const categoryId = randomUUID();
    const productId = randomUUID();
    const inventoryId = randomUUID();
    const recipeId = randomUUID();
    const shiftId = randomUUID();
    const role = db
      .prepare("SELECT id FROM roles WHERE name='ADMIN'")
      .get() as { id: string };
    db.prepare(
      "INSERT INTO users(id,role_id,username,display_name,password_hash,created_at,updated_at,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?)",
    ).run(
      userId,
      role.id,
      "admin",
      "Admin",
      "hash",
      now,
      now,
      identity.deviceId,
      identity.branchId,
    );
    const menu = new SqliteMenuRepository(db, identity);
    menu.saveCategory(
      {
        id: categoryId,
        name: "Menu",
        nameAr: null,
        displayOrder: 0,
        active: true,
      },
      userId,
    );
    menu.saveProduct(
      {
        id: productId,
        categoryId,
        name: "Item",
        nameAr: null,
        nameKu: null,
        price: 1_000,
        destination: "CAFE",
        displayOrder: 0,
        active: true,
        available: true,
      },
      userId,
    );
    db.prepare(
      "INSERT INTO inventory_items(id,name,unit,base_unit,current_quantity_base,created_at,updated_at,device_id,branch_id) VALUES(?,'Milk','ml','ml',?,?,?,?,?)",
    ).run(inventoryId, 100, now, now, identity.deviceId, identity.branchId);
    db.prepare(
      "INSERT INTO product_recipes(id,product_id,created_at,updated_at) VALUES(?,?,?,?)",
    ).run(recipeId, productId, now, now);
    db.prepare(
      "INSERT INTO product_recipe_items(id,recipe_id,inventory_item_id,quantity_base) VALUES(?,?,?,?)",
    ).run(randomUUID(), recipeId, inventoryId, 200);
    db.prepare(
      "INSERT INTO cashier_shifts(id,cashier_id,status,opened_at,opening_cash,device_id,branch_id) VALUES(?,?,'OPEN',?,?,?,?)",
    ).run(shiftId, userId, now, 0, identity.deviceId, identity.branchId);
    const service = new OrderService(db, menu, identity);
    const user: SessionUser = {
      id: userId,
      username: "admin",
      displayName: "Admin",
      role: "ADMIN",
      permissions: ["pos.use"],
    };
    expect(() =>
      service.complete(
        {
          operationId: randomUUID(),
          shiftId,
          items: [{ productId, quantity: 1 }],
          cashReceived: 2_000,
        },
        user,
      ),
    ).toThrow(/Insufficient/);
    for (const table of [
      "orders",
      "cash_transactions",
      "financial_transactions",
      "inventory_movements",
      "print_jobs",
    ])
      expect(
        (
          db.prepare(`SELECT count(*) count FROM ${table}`).get() as {
            count: number;
          }
        ).count,
      ).toBe(0);
    expect(
      (
        db
          .prepare(
            "SELECT current_quantity_base value FROM inventory_items WHERE id=?",
          )
          .get(inventoryId) as { value: number }
      ).value,
    ).toBe(100);
  });
});
