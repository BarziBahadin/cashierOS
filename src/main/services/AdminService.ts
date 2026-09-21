import { randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import type { Database } from "better-sqlite3";
import {
  assertMoney,
  lineAmount,
  calculateExpectedCash,
} from "../../shared/calculations";
import type {
  AccountingData,
  DashboardData,
  DateRange,
  InventoryRow,
  LogRow,
  MovementRow,
  OrderRow,
  PrinterRow,
  PrintJobRow,
  PurchaseRow,
  ReportData,
  ShiftRow,
  UserRow,
} from "../../shared/admin";
import type { ReceiptPrintData, SessionUser } from "../../shared/domain";

type Identity = { deviceId: string; branchId: string };
const now = () => new Date().toISOString();
export class AdminService {
  constructor(
    private readonly db: Database,
    private readonly identity: Identity,
  ) {}
  dashboard(): DashboardData {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const from = start.toISOString();
    const totals = this.db
      .prepare(
        "SELECT coalesce(sum(subtotal),0) todaySales,coalesce(sum(service_amount),0) todayService,count(*) todayOrders FROM orders WHERE status='PAID' AND created_at>=?",
      )
      .get(from) as Pick<
      DashboardData,
      "todaySales" | "todayService" | "todayOrders"
    >;
    const scalar = (sql: string) =>
      (this.db.prepare(sql).get() as { value: number }).value;
    const recent = this.db
      .prepare(
        `SELECT o.id,o.order_number orderNumber,o.total,o.status,u.display_name cashier,o.created_at createdAt FROM orders o JOIN users u ON u.id=o.cashier_id ORDER BY o.created_at DESC LIMIT 8`,
      )
      .all() as DashboardData["recentOrders"];
    return {
      ...totals,
      openShifts: scalar(
        "SELECT count(*) value FROM cashier_shifts WHERE status='OPEN'",
      ),
      failedPrintJobs: scalar(
        "SELECT count(*) value FROM print_jobs WHERE status='FAILED'",
      ),
      lowStockItems: scalar(
        "SELECT count(*) value FROM inventory_items WHERE active=1 AND current_quantity_base<=minimum_quantity_base",
      ),
      setup: {
        categories: scalar(
          "SELECT count(*) value FROM categories WHERE active=1 AND deleted_at IS NULL",
        ),
        products: scalar(
          "SELECT count(*) value FROM products WHERE active=1 AND deleted_at IS NULL",
        ),
        printers: scalar(
          "SELECT count(DISTINCT printer_type) value FROM printers WHERE active=1",
        ),
        inventoryItems: scalar(
          "SELECT count(*) value FROM inventory_items WHERE active=1 AND deleted_at IS NULL",
        ),
      },
      recentOrders: recent,
    };
  }
  orders(range?: DateRange, cashierId?: string): OrderRow[] {
    const clauses: string[] = [];
    const params: string[] = [];
    if (range) {
      clauses.push("o.created_at>=? AND o.created_at<?");
      params.push(range.from, range.toExclusive);
    }
    if (cashierId) {
      clauses.push("o.cashier_id=?");
      params.push(cashierId);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    return this.db
      .prepare(
        `SELECT o.id,o.order_number orderNumber,u.display_name cashier,o.shift_id shiftId,o.subtotal,o.service_amount serviceAmount,o.total,o.cash_received cashReceived,o.change_given changeGiven,o.status,o.created_at createdAt,count(oi.id) items FROM orders o JOIN users u ON u.id=o.cashier_id LEFT JOIN order_items oi ON oi.order_id=o.id ${where} GROUP BY o.id ORDER BY o.created_at DESC LIMIT 1000`,
      )
      .all(...params) as OrderRow[];
  }
  inventory(): InventoryRow[] {
    return (
      this.db
        .prepare(
          "SELECT id,name,name_ku nameKu,unit,base_unit baseUnit,current_quantity_base currentQuantityBase,minimum_quantity_base minimumQuantityBase,purchase_cost purchaseCost,active FROM inventory_items WHERE deleted_at IS NULL ORDER BY name",
        )
        .all() as (Omit<InventoryRow, "active"> & { active: number })[]
    ).map((x) => ({ ...x, active: x.active === 1 }));
  }
  movements(): MovementRow[] {
    return this.db
      .prepare(
        `SELECT m.id,i.name itemName,i.name_ku itemNameKu,m.movement_type movementType,m.quantity_base quantityBase,m.before_quantity_base beforeQuantityBase,m.after_quantity_base afterQuantityBase,m.reference_type referenceType,m.note,m.created_at createdAt,u.display_name actor FROM inventory_movements m JOIN inventory_items i ON i.id=m.inventory_item_id JOIN users u ON u.id=m.created_by ORDER BY m.created_at DESC LIMIT 1000`,
      )
      .all() as MovementRow[];
  }
  saveInventory(
    input: {
      id?: string;
      name: string;
      nameKu?: string;
      unit: string;
      baseUnit: "mg" | "ml" | "piece";
      minimumQuantityBase: number;
      purchaseCost: number;
      active: boolean;
    },
    user: SessionUser,
  ): string {
    assertMoney(input.minimumQuantityBase, "minimum quantity");
    assertMoney(input.purchaseCost, "purchase cost");
    const id = input.id ?? randomUUID(),
      stamp = now();
    this.db
      .transaction(() => {
        this.db
          .prepare(
            `INSERT INTO inventory_items(id,name,name_ku,unit,base_unit,minimum_quantity_base,purchase_cost,active,created_at,updated_at,created_by,updated_by,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,name_ku=excluded.name_ku,unit=excluded.unit,base_unit=excluded.base_unit,minimum_quantity_base=excluded.minimum_quantity_base,purchase_cost=excluded.purchase_cost,active=excluded.active,updated_at=excluded.updated_at,updated_by=excluded.updated_by,version=version+1`,
          )
          .run(
            id,
            input.name,
            input.nameKu ?? null,
            input.unit,
            input.baseUnit,
            input.minimumQuantityBase,
            input.purchaseCost,
            input.active ? 1 : 0,
            stamp,
            stamp,
            user.id,
            user.id,
            this.identity.deviceId,
            this.identity.branchId,
          );
        this.audit(
          user,
          "INVENTORY_ITEM_SAVED",
          "inventory_item",
          id,
          input,
          stamp,
        );
      })
      .immediate();
    return id;
  }
  deleteInventory(itemId: string, user: SessionUser): void {
    const stamp = now();
    this.db
      .transaction(() => {
        const item = this.db
          .prepare(
            "SELECT name,current_quantity_base currentQuantityBase FROM inventory_items WHERE id=? AND deleted_at IS NULL",
          )
          .get(itemId) as
          { name: string; currentQuantityBase: number } | undefined;
        if (!item) throw new Error("Inventory item not found");
        if (item.currentQuantityBase !== 0)
          throw new Error("Set this item's stock to zero before deleting it");
        const recipeCount = (
          this.db
            .prepare(
              "SELECT count(*) value FROM product_recipe_items WHERE inventory_item_id=?",
            )
            .get(itemId) as { value: number }
        ).value;
        if (recipeCount > 0)
          throw new Error(
            "Remove this item from all product recipes before deleting it",
          );
        this.db
          .prepare(
            "UPDATE inventory_items SET active=0,deleted_at=?,updated_at=?,updated_by=?,version=version+1 WHERE id=?",
          )
          .run(stamp, stamp, user.id, itemId);
        this.audit(
          user,
          "INVENTORY_ITEM_DELETED",
          "inventory_item",
          itemId,
          { name: item.name },
          stamp,
        );
      })
      .immediate();
  }
  adjustInventory(
    input: {
      itemId: string;
      quantityBase: number;
      type: "MANUAL_IN" | "MANUAL_OUT" | "WASTE" | "CORRECTION";
      note: string;
    },
    user: SessionUser,
  ): void {
    if (!Number.isSafeInteger(input.quantityBase) || input.quantityBase <= 0)
      throw new Error("Quantity must be positive");
    this.db
      .transaction(() => {
        const row = this.db
          .prepare(
            "SELECT current_quantity_base value FROM inventory_items WHERE id=? AND deleted_at IS NULL",
          )
          .get(input.itemId) as { value: number } | undefined;
        if (!row) throw new Error("Inventory item not found");
        const subtract = input.type === "MANUAL_OUT" || input.type === "WASTE";
        const after =
          row.value + (subtract ? -input.quantityBase : input.quantityBase);
        if (after < 0) throw new Error("Adjustment would make stock negative");
        const stamp = now();
        this.db
          .prepare(
            "UPDATE inventory_items SET current_quantity_base=?,updated_at=?,updated_by=?,version=version+1 WHERE id=?",
          )
          .run(after, stamp, user.id, input.itemId);
        this.db
          .prepare(
            "INSERT INTO inventory_movements(id,inventory_item_id,movement_type,quantity_base,before_quantity_base,after_quantity_base,reference_type,reference_id,created_by,created_at,note,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
          )
          .run(
            randomUUID(),
            input.itemId,
            input.type,
            subtract ? -input.quantityBase : input.quantityBase,
            row.value,
            after,
            "ADJUSTMENT",
            randomUUID(),
            user.id,
            stamp,
            input.note,
            this.identity.deviceId,
            this.identity.branchId,
          );
        this.audit(
          user,
          "INVENTORY_ADJUSTED",
          "inventory_item",
          input.itemId,
          { ...input, before: row.value, after },
          stamp,
        );
      })
      .immediate();
  }
  purchases(): PurchaseRow[] {
    return this.db
      .prepare(
        `SELECT p.id,p.supplier_name supplierName,p.total,p.purchased_at purchasedAt,u.display_name actor,count(pi.id) itemCount FROM purchases p JOIN users u ON u.id=p.created_by LEFT JOIN purchase_items pi ON pi.purchase_id=p.id GROUP BY p.id ORDER BY p.purchased_at DESC LIMIT 1000`,
      )
      .all() as PurchaseRow[];
  }
  createPurchase(
    input: {
      supplierName?: string;
      purchasedAt: string;
      items: Array<{
        inventoryItemId: string;
        quantityBase: number;
        lineTotal: number;
      }>;
    },
    user: SessionUser,
  ): string {
    if (!input.items.length) throw new Error("Purchase requires items");
    const id = randomUUID(),
      stamp = now();
    let total = 0;
    for (const x of input.items) {
      assertMoney(x.quantityBase, "quantity");
      assertMoney(x.lineTotal, "line total");
      if (x.quantityBase === 0) throw new Error("Quantity must be positive");
      total += x.lineTotal;
    }
    assertMoney(total, "purchase total");
    this.db
      .transaction(() => {
        this.db
          .prepare(
            "INSERT INTO purchases(id,supplier_name,total,purchased_at,created_by,created_at,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?)",
          )
          .run(
            id,
            input.supplierName ?? null,
            total,
            input.purchasedAt,
            user.id,
            stamp,
            this.identity.deviceId,
            this.identity.branchId,
          );
        for (const x of input.items) {
          const row = this.db
            .prepare(
              "SELECT current_quantity_base value,unit FROM inventory_items WHERE id=?",
            )
            .get(x.inventoryItemId) as
            { value: number; unit: string } | undefined;
          if (!row) throw new Error("Inventory item not found");
          const after = row.value + x.quantityBase;
          const scale =
            row.unit === "kg"
              ? 1_000_000
              : row.unit === "g"
                ? 1_000
                : row.unit === "liter"
                  ? 1_000
                  : 1;
          const purchaseCost = Math.round(
            (x.lineTotal * scale) / x.quantityBase,
          );
          this.db
            .prepare(
              "INSERT INTO purchase_items(id,purchase_id,inventory_item_id,quantity_base,unit_cost,line_total) VALUES(?,?,?,?,?,?)",
            )
            .run(
              randomUUID(),
              id,
              x.inventoryItemId,
              x.quantityBase,
              purchaseCost,
              x.lineTotal,
            );
          this.db
            .prepare(
              "UPDATE inventory_items SET current_quantity_base=?,purchase_cost=?,updated_at=?,updated_by=?,version=version+1 WHERE id=?",
            )
            .run(after, purchaseCost, stamp, user.id, x.inventoryItemId);
          this.db
            .prepare(
              "INSERT INTO inventory_movements(id,inventory_item_id,movement_type,quantity_base,before_quantity_base,after_quantity_base,reference_type,reference_id,created_by,created_at,device_id,branch_id) VALUES(?,?,'PURCHASE',?,?,?,?,?,?,?,?,?)",
            )
            .run(
              randomUUID(),
              x.inventoryItemId,
              x.quantityBase,
              row.value,
              after,
              "PURCHASE",
              id,
              user.id,
              stamp,
              this.identity.deviceId,
              this.identity.branchId,
            );
        }
        this.financial(
          "PURCHASE",
          total,
          "PURCHASE",
          id,
          null,
          user,
          "Stock purchase",
          stamp,
        );
        this.audit(
          user,
          "PURCHASE_CREATED",
          "purchase",
          id,
          { total, itemCount: input.items.length },
          stamp,
        );
      })
      .immediate();
    return id;
  }
  accounting(range: DateRange): AccountingData {
    const rows = this.db
      .prepare(
        `SELECT f.id,f.transaction_type type,f.amount,f.description,f.created_at createdAt,u.display_name actor FROM financial_transactions f JOIN users u ON u.id=f.created_by WHERE f.created_at>=? AND f.created_at<? ORDER BY f.created_at DESC`,
      )
      .all(range.from, range.toExclusive) as AccountingData["transactions"];
    const sum = (type: string) =>
      rows.filter((x) => x.type === type).reduce((n, x) => n + x.amount, 0);
    const sales = sum("SALE"),
      service = sum("SERVICE"),
      purchases = sum("PURCHASE"),
      expenses = sum("EXPENSE"),
      cashIn = sum("CASH_IN"),
      cashOut = sum("CASH_OUT");
    return {
      sales,
      service,
      purchases,
      expenses,
      cashIn,
      cashOut,
      result: sales + service + cashIn - purchases - expenses - cashOut,
      transactions: rows,
    };
  }
  createCashEntry(
    input: {
      type: "EXPENSE" | "CASH_IN" | "CASH_OUT";
      amount: number;
      description: string;
      shiftId?: string;
    },
    user: SessionUser,
  ): string {
    assertMoney(input.amount, "amount");
    if (input.amount === 0) throw new Error("Amount must be positive");
    const id = randomUUID(),
      stamp = now();
    this.db
      .transaction(() => {
        if (input.shiftId) {
          const drawer = this.db
            .prepare(
              "SELECT cashier_id cashierId FROM cashier_shifts WHERE id=? AND status='OPEN'",
            )
            .get(input.shiftId) as { cashierId: string } | undefined;
          if (!drawer) throw new Error("An open cash drawer is required");
          if (user.role !== "ADMIN" && drawer.cashierId !== user.id)
            throw new Error("Permission denied");
        }
        if (input.type === "EXPENSE")
          this.db
            .prepare(
              "INSERT INTO expenses(id,description,amount,shift_id,occurred_at,created_by,created_at,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?)",
            )
            .run(
              id,
              input.description,
              input.amount,
              input.shiftId ?? null,
              stamp,
              user.id,
              stamp,
              this.identity.deviceId,
              this.identity.branchId,
            );
        this.financial(
          input.type,
          input.amount,
          input.type,
          id,
          input.shiftId ?? null,
          user,
          input.description,
          stamp,
        );
        this.audit(
          user,
          `${input.type}_CREATED`,
          input.type.toLowerCase(),
          id,
          input,
          stamp,
        );
      })
      .immediate();
    return id;
  }
  shifts(cashierId?: string): ShiftRow[] {
    return this.db
      .prepare(
        `SELECT s.id,u.display_name cashier,s.status,s.opened_at openedAt,s.opening_cash openingCash,s.closed_at closedAt,s.expected_cash expectedCash,s.actual_cash actualCash,s.difference FROM cashier_shifts s JOIN users u ON u.id=s.cashier_id ${cashierId ? "WHERE s.cashier_id=?" : ""} ORDER BY s.opened_at DESC LIMIT 500`,
      )
      .all(...(cashierId ? [cashierId] : [])) as ShiftRow[];
  }
  shiftCosts(
    shiftId: string,
    user: SessionUser,
  ): Array<{
    productId: string;
    name: string;
    saleUnit: "piece" | "kg";
    quantity: number;
    sellingPrice: number;
    purchaseCost: number | null;
  }> {
    const shift = this.db
      .prepare(
        "SELECT cashier_id cashierId,status FROM cashier_shifts WHERE id=?",
      )
      .get(shiftId) as { cashierId: string; status: string } | undefined;
    if (!shift || shift.status !== "OPEN")
      throw new Error("Open cash drawer not found");
    if (user.role !== "ADMIN" && shift.cashierId !== user.id)
      throw new Error("Permission denied");
    return this.db
      .prepare(
        `SELECT oi.product_id productId,oi.product_name name,oi.sale_unit saleUnit,
      round(sum(oi.quantity),3) quantity,round(sum(oi.line_total)/sum(oi.quantity)) sellingPrice,p.purchase_cost purchaseCost
      FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN products p ON p.id=oi.product_id
      WHERE o.shift_id=? AND o.status='PAID' GROUP BY oi.product_id,oi.sale_unit ORDER BY oi.product_name`,
      )
      .all(shiftId) as ReturnType<AdminService["shiftCosts"]>;
  }
  closeShift(
    input: {
      shiftId: string;
      actualCash: number;
      costs?: Array<{ productId: string; purchaseCost: number }>;
    },
    user: SessionUser,
  ): void {
    assertMoney(input.actualCash, "actual cash");
    this.db
      .transaction(() => {
        const shift = this.db
          .prepare(
            "SELECT opening_cash opening,cashier_id cashierId FROM cashier_shifts WHERE id=? AND status='OPEN'",
          )
          .get(input.shiftId) as
          { opening: number; cashierId: string } | undefined;
        if (!shift) throw new Error("Open shift not found");
        if (user.role !== "ADMIN" && shift.cashierId !== user.id)
          throw new Error("Permission denied");
        const reviewed = input.costs ?? [];
        if (new Set(reviewed.map((x) => x.productId)).size !== reviewed.length)
          throw new Error("Duplicate product cost");
        for (const cost of reviewed) {
          assertMoney(cost.purchaseCost, "purchase cost");
          const lines = this.db
            .prepare(
              `SELECT oi.id,oi.quantity,oi.unit_cost oldCost FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.shift_id=? AND o.status='PAID' AND oi.product_id=?`,
            )
            .all(input.shiftId, cost.productId) as Array<{
            id: string;
            quantity: number;
            oldCost: number | null;
          }>;
          if (!lines.length)
            throw new Error("Product was not sold in this cash drawer");
          for (const line of lines)
            this.db
              .prepare(
                "UPDATE order_items SET unit_cost=?,cost_total=? WHERE id=?",
              )
              .run(
                cost.purchaseCost,
                lineAmount(cost.purchaseCost, line.quantity),
                line.id,
              );
          this.db
            .prepare(
              "UPDATE products SET purchase_cost=?,updated_at=?,updated_by=?,version=version+1 WHERE id=?",
            )
            .run(cost.purchaseCost, now(), user.id, cost.productId);
          this.audit(
            user,
            "DRAWER_COST_REVIEWED",
            "product",
            cost.productId,
            {
              shiftId: input.shiftId,
              purchaseCost: cost.purchaseCost,
              previousCosts: lines.map((x) => x.oldCost),
            },
            now(),
          );
        }
        const totals = this.db
          .prepare(
            `SELECT coalesce(sum(CASE WHEN transaction_type IN ('SALE','SERVICE') THEN amount ELSE 0 END),0) sales,coalesce(sum(CASE WHEN transaction_type='CASH_IN' THEN amount ELSE 0 END),0) cashIn,coalesce(sum(CASE WHEN transaction_type='REFUND' THEN amount ELSE 0 END),0) refunds,coalesce(sum(CASE WHEN transaction_type IN ('CASH_OUT','EXPENSE') THEN amount ELSE 0 END),0) cashOut FROM financial_transactions WHERE shift_id=?`,
          )
          .get(input.shiftId) as {
          sales: number;
          cashIn: number;
          refunds: number;
          cashOut: number;
        };
        const expected = calculateExpectedCash({
          opening: shift.opening,
          ...totals,
        });
        const stamp = now();
        this.db
          .prepare(
            "UPDATE cashier_shifts SET status='CLOSED',closed_at=?,expected_cash=?,actual_cash=?,difference=?,version=version+1 WHERE id=?",
          )
          .run(
            stamp,
            expected,
            input.actualCash,
            input.actualCash - expected,
            input.shiftId,
          );
        this.audit(
          user,
          "SHIFT_CLOSED",
          "shift",
          input.shiftId,
          {
            expected,
            actual: input.actualCash,
            difference: input.actualCash - expected,
          },
          stamp,
        );
      })
      .immediate();
  }
  users(): UserRow[] {
    const rows = this.db
      .prepare(
        `SELECT u.id,u.username,u.display_name displayName,r.name role,u.active FROM users u JOIN roles r ON r.id=u.role_id WHERE u.deleted_at IS NULL ORDER BY u.display_name`,
      )
      .all() as Array<
      Omit<UserRow, "active" | "permissions"> & { active: number }
    >;
    return rows.map((x) => ({
      ...x,
      active: x.active === 1,
      permissions: (
        this.db
          .prepare(
            `SELECT p.code FROM users u JOIN role_permissions rp ON rp.role_id=u.role_id JOIN permissions p ON p.id=rp.permission_id LEFT JOIN user_permissions up ON up.user_id=u.id AND up.permission_id=p.id WHERE u.id=? AND coalesce(up.allowed,1)=1 UNION SELECT p.code FROM user_permissions up JOIN permissions p ON p.id=up.permission_id WHERE up.user_id=? AND up.allowed=1`,
          )
          .all(x.id, x.id) as { code: string }[]
      ).map((p) => p.code),
    }));
  }
  async saveUser(
    input: {
      id?: string;
      username: string;
      displayName: string;
      role: "ADMIN" | "CASHIER";
      password?: string;
      pin?: string;
      active: boolean;
    },
    actor: SessionUser,
  ): Promise<string> {
    const id = input.id ?? randomUUID(),
      stamp = now();
    const passwordHash = input.password
      ? await hash(input.password, {
          memoryCost: 19456,
          timeCost: 2,
          parallelism: 1,
        })
      : null;
    const pinHash = input.pin
      ? await hash(input.pin, {
          memoryCost: 19456,
          timeCost: 2,
          parallelism: 1,
        })
      : null;
    this.db
      .transaction(() => {
        const role = this.db
          .prepare("SELECT id FROM roles WHERE name=?")
          .get(input.role) as { id: string } | undefined;
        if (!role) throw new Error("Role not found");
        if (input.id)
          this.db
            .prepare(
              `UPDATE users SET role_id=?,username=?,display_name=?,active=?,password_hash=coalesce(?,password_hash),pin_hash=coalesce(?,pin_hash),updated_at=?,updated_by=?,version=version+1 WHERE id=?`,
            )
            .run(
              role.id,
              input.username,
              input.displayName,
              input.active ? 1 : 0,
              passwordHash,
              pinHash,
              stamp,
              actor.id,
              id,
            );
        else {
          if (!passwordHash && !pinHash)
            throw new Error("Password or PIN is required");
          this.db
            .prepare(
              "INSERT INTO users(id,role_id,username,display_name,password_hash,pin_hash,active,created_at,updated_at,created_by,updated_by,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
            )
            .run(
              id,
              role.id,
              input.username,
              input.displayName,
              passwordHash,
              pinHash,
              input.active ? 1 : 0,
              stamp,
              stamp,
              actor.id,
              actor.id,
              this.identity.deviceId,
              this.identity.branchId,
            );
        }
        this.audit(
          actor,
          "USER_SAVED",
          "user",
          id,
          { username: input.username, role: input.role, active: input.active },
          stamp,
        );
      })
      .immediate();
    return id;
  }
  setUserPermission(
    userId: string,
    permission: string,
    allowed: boolean,
    actor: SessionUser,
  ): void {
    const stamp = now();
    this.db
      .transaction(() => {
        const row = this.db
          .prepare("SELECT id FROM permissions WHERE code=?")
          .get(permission) as { id: string } | undefined;
        if (!row) throw new Error("Unknown permission");
        if (!this.db.prepare("SELECT id FROM users WHERE id=?").get(userId))
          throw new Error("User not found");
        this.db
          .prepare(
            "INSERT INTO user_permissions(user_id,permission_id,allowed) VALUES(?,?,?) ON CONFLICT(user_id,permission_id) DO UPDATE SET allowed=excluded.allowed",
          )
          .run(userId, row.id, allowed ? 1 : 0);
        this.audit(
          actor,
          "USER_PERMISSION_CHANGED",
          "user",
          userId,
          { permission, allowed },
          stamp,
        );
      })
      .immediate();
  }
  printers(): PrinterRow[] {
    return (
      this.db
        .prepare(
          `SELECT p.id,p.name,p.printer_type printerType,p.connection_type connectionType,p.connection_json connectionJson,p.active,p.last_successful_print_at lastSuccessfulPrintAt,sum(CASE WHEN j.status IN ('PENDING','PRINTING') THEN 1 ELSE 0 END) pending,sum(CASE WHEN j.status='FAILED' THEN 1 ELSE 0 END) failed FROM printers p LEFT JOIN print_jobs j ON j.printer_id=p.id GROUP BY p.id ORDER BY p.printer_type`,
        )
        .all() as Array<Omit<PrinterRow, "active"> & { active: number }>
    ).map((x) => ({ ...x, active: x.active === 1 }));
  }
  savePrinter(
    input: {
      id?: string;
      name: string;
      printerType: "CASHIER" | "KITCHEN" | "CAFE";
      connectionType: "WINDOWS" | "TCP";
      connectionJson: string;
      active: boolean;
    },
    user: SessionUser,
  ): string {
    const config = JSON.parse(input.connectionJson) as Record<string, unknown>;
    if (
      input.connectionType === "TCP" &&
      (typeof config.host !== "string" ||
        !config.host ||
        !Number.isInteger(config.port ?? 9100) ||
        Number(config.port ?? 9100) < 1 ||
        Number(config.port ?? 9100) > 65535)
    )
      throw new Error("Invalid TCP printer configuration");
    if (
      input.connectionType === "WINDOWS" &&
      (typeof config.systemName !== "string" || !config.systemName.trim())
    )
      throw new Error("Invalid Windows printer name");
    const id = input.id ?? randomUUID(),
      stamp = now();
    this.db
      .transaction(() => {
        if (input.active)
          this.db
            .prepare(
              "UPDATE printers SET active=0 WHERE printer_type=? AND id<>?",
            )
            .run(input.printerType, id);
        this.db
          .prepare(
            `INSERT INTO printers(id,name,printer_type,connection_type,connection_json,active,created_at,updated_at,updated_by,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,printer_type=excluded.printer_type,connection_type=excluded.connection_type,connection_json=excluded.connection_json,active=excluded.active,updated_at=excluded.updated_at,updated_by=excluded.updated_by,version=version+1`,
          )
          .run(
            id,
            input.name,
            input.printerType,
            input.connectionType,
            input.connectionJson,
            input.active ? 1 : 0,
            stamp,
            stamp,
            user.id,
            this.identity.deviceId,
            this.identity.branchId,
          );
        this.audit(user, "PRINTER_SAVED", "printer", id, input, stamp);
      })
      .immediate();
    return id;
  }
  deletePrinter(id: string, user: SessionUser): void {
    const stamp = now();
    this.db
      .transaction(() => {
        const printer = this.db
          .prepare(
            "SELECT name,printer_type printerType FROM printers WHERE id=?",
          )
          .get(id) as { name: string; printerType: string } | undefined;
        if (!printer) throw new Error("Printer not found");
        this.db
          .prepare("UPDATE print_jobs SET printer_id=NULL WHERE printer_id=?")
          .run(id);
        this.db.prepare("DELETE FROM printers WHERE id=?").run(id);
        this.audit(user, "PRINTER_DELETED", "printer", id, printer, stamp);
      })
      .immediate();
  }
  resetTransactionalData(user: SessionUser): void {
    const stamp = now();
    this.db
      .transaction(() => {
        const counts = {
          orders: (
            this.db.prepare("SELECT count(*) value FROM orders").get() as {
              value: number;
            }
          ).value,
          shifts: (
            this.db
              .prepare("SELECT count(*) value FROM cashier_shifts")
              .get() as { value: number }
          ).value,
          purchases: (
            this.db.prepare("SELECT count(*) value FROM purchases").get() as {
              value: number;
            }
          ).value,
        };
        this.db.prepare("DELETE FROM system_logs").run();
        this.db.prepare("DELETE FROM audit_logs").run();
        this.db.prepare("DELETE FROM print_jobs").run();
        this.db.prepare("DELETE FROM order_inventory_usage").run();
        this.db.prepare("DELETE FROM inventory_movements").run();
        this.db.prepare("DELETE FROM purchase_items").run();
        this.db.prepare("DELETE FROM purchases").run();
        this.db.prepare("DELETE FROM expenses").run();
        this.db.prepare("DELETE FROM financial_transactions").run();
        this.db.prepare("DELETE FROM cash_transactions").run();
        this.db.prepare("DELETE FROM order_items").run();
        this.db.prepare("DELETE FROM orders").run();
        this.db.prepare("DELETE FROM cashier_shifts").run();
        this.db
          .prepare(
            "UPDATE inventory_items SET current_quantity_base=0,updated_at=?,updated_by=?,version=version+1",
          )
          .run(stamp, user.id);
        this.audit(
          user,
          "TRANSACTIONAL_DATA_RESET",
          "system",
          this.identity.branchId,
          counts,
          stamp,
        );
      })
      .immediate();
  }
  printJobs(): PrintJobRow[] {
    return this.db
      .prepare(
        `SELECT j.id,o.order_number orderNumber,j.printer_type printerType,j.job_type jobType,j.status,j.attempt_count attemptCount,j.created_at createdAt,j.error_message errorMessage FROM print_jobs j JOIN orders o ON o.id=j.order_id ORDER BY j.created_at DESC LIMIT 1000`,
      )
      .all() as PrintJobRow[];
  }
  retryPrintJob(id: string, user: SessionUser): void {
    const stamp = now();
    this.db
      .transaction(() => {
        const changed = this.db
          .prepare(
            "UPDATE print_jobs SET status='PENDING',attempt_count=0,next_attempt_at=?,lease_expires_at=NULL,error_message=NULL WHERE id=? AND status IN ('FAILED','CANCELLED')",
          )
          .run(stamp, id);
        if (changed.changes !== 1)
          throw new Error("Only failed or cancelled jobs can be retried");
        this.audit(user, "PRINT_JOB_RETRIED", "print_job", id, {}, stamp);
      })
      .immediate();
  }
  logs(type: "audit" | "system"): LogRow[] {
    if (type === "audit")
      return this.db
        .prepare(
          `SELECT a.id,a.timestamp,u.display_name user,a.event,a.entity_type entityType,a.entity_id entityId,coalesce(a.metadata_json,'{}') metadata FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.timestamp DESC LIMIT 2000`,
        )
        .all() as LogRow[];
    return this.db
      .prepare(
        `SELECT s.id,s.timestamp,u.display_name user,s.event_type event,s.module,s.entity_type entityType,s.entity_id entityId,coalesce(s.metadata_json,'{}') metadata FROM system_logs s LEFT JOIN users u ON u.id=s.user_id ORDER BY s.timestamp DESC LIMIT 2000`,
      )
      .all() as LogRow[];
  }
  settings(): Record<string, unknown> {
    return Object.fromEntries(
      (
        this.db
          .prepare("SELECT key,value_json value FROM settings ORDER BY key")
          .all() as { key: string; value: string }[]
      ).map((x) => [x.key, JSON.parse(x.value)]),
    );
  }
  updateSetting(key: string, value: unknown, user: SessionUser): void {
    const allowed = [
      "restaurant.name",
      "currency",
      "service",
      "inventory.allowNegative",
      "receipt.footer",
    ];
    if (!allowed.includes(key)) throw new Error("Setting is not editable");
    if (
      key === "restaurant.name" &&
      (typeof value !== "string" ||
        value.trim().length < 1 ||
        value.length > 120)
    )
      throw new Error("Invalid restaurant name");
    if (
      key === "currency" &&
      (typeof value !== "string" || !/^[A-Z]{3}$/.test(value))
    )
      throw new Error("Invalid currency code");
    if (
      key === "receipt.footer" &&
      (typeof value !== "string" || value.length > 300)
    )
      throw new Error("Invalid receipt footer");
    if (key === "inventory.allowNegative" && typeof value !== "boolean")
      throw new Error("Invalid inventory policy");
    if (key === "service") {
      const service = value as { enabled?: unknown; basisPoints?: unknown };
      if (
        !service ||
        typeof service !== "object" ||
        typeof service.enabled !== "boolean" ||
        !Number.isInteger(service.basisPoints) ||
        Number(service.basisPoints) < 0 ||
        Number(service.basisPoints) > 10_000
      )
        throw new Error("Invalid service charge setting");
    }
    const stamp = now();
    this.db
      .transaction(() => {
        const old = this.db
          .prepare("SELECT value_json value FROM settings WHERE key=?")
          .get(key) as { value: string } | undefined;
        this.db
          .prepare(
            "INSERT INTO settings(key,value_json,updated_at,updated_by) VALUES(?,?,?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at,updated_by=excluded.updated_by,version=version+1",
          )
          .run(key, JSON.stringify(value), stamp, user.id);
        this.audit(
          user,
          "SETTING_CHANGED",
          "setting",
          key,
          { old: old ? JSON.parse(old.value) : null, value },
          stamp,
        );
      })
      .immediate();
  }
  report(range: DateRange): ReportData {
    const orders = this.orders(range);
    const summary = this.db
      .prepare(
        `SELECT count(*) orders,coalesce(sum(subtotal),0) sales,coalesce(sum(service_amount),0) service,coalesce(round(avg(total)),0) averageOrder FROM orders WHERE status='PAID' AND created_at>=? AND created_at<?`,
      )
      .get(range.from, range.toExclusive) as ReportData["summary"];
    const products = this.db
      .prepare(
        `SELECT oi.product_id productId,oi.product_name name,oi.sale_unit saleUnit,round(sum(oi.quantity),3) quantity,sum(oi.line_total) sales,coalesce(sum(oi.cost_total),0) cost,coalesce(sum(CASE WHEN oi.cost_total IS NOT NULL THEN oi.line_total-oi.cost_total ELSE 0 END),0) profit,sum(CASE WHEN oi.cost_total IS NULL THEN 1 ELSE 0 END) missingCosts FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status='PAID' AND o.created_at>=? AND o.created_at<? GROUP BY oi.product_id,oi.sale_unit ORDER BY sales DESC`,
      )
      .all(range.from, range.toExclusive) as ReportData["products"];
    const categories = this.db
      .prepare(
        `SELECT c.name,oi.sale_unit saleUnit,round(sum(oi.quantity),3) quantity,sum(oi.line_total) sales FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN products p ON p.id=oi.product_id JOIN categories c ON c.id=p.category_id WHERE o.status='PAID' AND o.created_at>=? AND o.created_at<? GROUP BY c.id,c.name,oi.sale_unit ORDER BY sales DESC`,
      )
      .all(range.from, range.toExclusive) as ReportData["categories"];
    const inventory = this.db
      .prepare(
        `SELECT i.name item,m.movement_type type,m.quantity_base quantityBase,m.created_at createdAt FROM inventory_movements m JOIN inventory_items i ON i.id=m.inventory_item_id WHERE m.created_at>=? AND m.created_at<? ORDER BY m.created_at DESC`,
      )
      .all(range.from, range.toExclusive) as ReportData["inventory"];
    const purchases = this.db
      .prepare(
        `SELECT p.id,p.supplier_name supplierName,p.total,p.purchased_at purchasedAt,u.display_name actor,count(pi.id) itemCount FROM purchases p JOIN users u ON u.id=p.created_by LEFT JOIN purchase_items pi ON pi.purchase_id=p.id WHERE p.purchased_at>=? AND p.purchased_at<? GROUP BY p.id ORDER BY p.purchased_at DESC`,
      )
      .all(range.from, range.toExclusive) as ReportData["purchases"];
    const shifts = this.db
      .prepare(
        `SELECT s.id,u.display_name cashier,s.status,s.opened_at openedAt,s.opening_cash openingCash,s.closed_at closedAt,s.expected_cash expectedCash,s.actual_cash actualCash,s.difference FROM cashier_shifts s JOIN users u ON u.id=s.cashier_id WHERE s.opened_at>=? AND s.opened_at<? ORDER BY s.opened_at DESC`,
      )
      .all(range.from, range.toExclusive) as ReportData["shifts"];
    const financial = this.db
      .prepare(
        `SELECT transaction_type type,amount,description,created_at createdAt FROM financial_transactions WHERE created_at>=? AND created_at<? ORDER BY created_at DESC`,
      )
      .all(range.from, range.toExclusive) as ReportData["financial"];
    const expenses = financial
      .filter((x) => x.type === "EXPENSE")
      .reduce((n, x) => n + x.amount, 0);
    const cost = products.reduce((n, x) => n + x.cost, 0);
    const missingCosts = products.reduce((n, x) => n + x.missingCosts, 0);
    const grossProfit = missingCosts ? null : summary.sales - cost;
    const netProfit =
      grossProfit === null ? null : grossProfit + summary.service - expenses;
    const profitability = {
      cost,
      expenses,
      missingCosts,
      grossProfit,
      netProfit,
      margin:
        grossProfit === null || !summary.sales
          ? null
          : (grossProfit / summary.sales) * 100,
      roi:
        netProfit === null || !(cost + expenses)
          ? null
          : (netProfit / (cost + expenses)) * 100,
    };
    return {
      profitability,
      summary,
      orders,
      products,
      categories,
      inventory,
      purchases,
      shifts,
      financial,
    };
  }
  recipe(productId: string): Array<{
    inventoryItemId: string;
    inventoryName: string;
    quantityBase: number;
    baseUnit: string;
  }> {
    return this.db
      .prepare(
        `SELECT pri.inventory_item_id inventoryItemId,i.name inventoryName,pri.quantity_base quantityBase,i.base_unit baseUnit FROM product_recipe_items pri JOIN product_recipes pr ON pr.id=pri.recipe_id JOIN inventory_items i ON i.id=pri.inventory_item_id WHERE pr.product_id=? ORDER BY i.name`,
      )
      .all(productId) as Array<{
      inventoryItemId: string;
      inventoryName: string;
      quantityBase: number;
      baseUnit: string;
    }>;
  }
  saveRecipe(
    productId: string,
    items: Array<{ inventoryItemId: string; quantityBase: number }>,
    user: SessionUser,
  ): void {
    const stamp = now();
    this.db
      .transaction(() => {
        if (
          !this.db.prepare("SELECT id FROM products WHERE id=?").get(productId)
        )
          throw new Error("Product not found");
        let recipe = this.db
          .prepare("SELECT id FROM product_recipes WHERE product_id=?")
          .get(productId) as { id: string } | undefined;
        if (!recipe) {
          recipe = { id: randomUUID() };
          this.db
            .prepare(
              "INSERT INTO product_recipes(id,product_id,created_at,updated_at) VALUES(?,?,?,?)",
            )
            .run(recipe.id, productId, stamp, stamp);
        }
        this.db
          .prepare("DELETE FROM product_recipe_items WHERE recipe_id=?")
          .run(recipe.id);
        const insert = this.db.prepare(
          "INSERT INTO product_recipe_items(id,recipe_id,inventory_item_id,quantity_base) VALUES(?,?,?,?)",
        );
        for (const item of items) {
          if (
            !Number.isSafeInteger(item.quantityBase) ||
            item.quantityBase <= 0
          )
            throw new Error("Recipe quantity must be positive");
          insert.run(
            randomUUID(),
            recipe.id,
            item.inventoryItemId,
            item.quantityBase,
          );
        }
        this.db
          .prepare(
            "UPDATE product_recipes SET updated_at=?,version=version+1 WHERE id=?",
          )
          .run(stamp, recipe.id);
        this.audit(
          user,
          "PRODUCT_RECIPE_SAVED",
          "product",
          productId,
          { items },
          stamp,
        );
      })
      .immediate();
  }
  reprintOrder(orderId: string, user: SessionUser): ReceiptPrintData {
    const source = this.db
      .prepare(
        "SELECT j.id,j.payload_json payload FROM print_jobs j WHERE j.order_id=? AND j.job_type='CUSTOMER_RECEIPT' ORDER BY j.created_at LIMIT 1",
      )
      .get(orderId) as
      | {
          id: string;
          payload: string;
        }
      | undefined;
    if (!source) throw new Error("Original receipt job not found");
    const receipt = JSON.parse(source.payload) as ReceiptPrintData;
    this.audit(
      user,
      "ORDER_REPRINT_PREVIEW_OPENED",
      "order",
      orderId,
      { sourcePrintJobId: source.id },
      now(),
    );
    return receipt;
  }
  voidOrder(orderId: string, reason: string, user: SessionUser): void {
    const stamp = now();
    this.db
      .transaction(() => {
        const order = this.db
          .prepare(
            "SELECT total,shift_id shiftId,status FROM orders WHERE id=?",
          )
          .get(orderId) as
          { total: number; shiftId: string; status: string } | undefined;
        if (!order || order.status !== "PAID")
          throw new Error("Only a paid order can be voided");
        const usage = this.db
          .prepare(
            "SELECT inventory_item_id itemId,sum(quantity_base) quantity FROM order_inventory_usage WHERE order_id=? GROUP BY inventory_item_id",
          )
          .all(orderId) as Array<{ itemId: string; quantity: number }>;
        for (const item of usage) {
          const current = (
            this.db
              .prepare(
                "SELECT current_quantity_base value FROM inventory_items WHERE id=?",
              )
              .get(item.itemId) as { value: number }
          ).value;
          const after = current + item.quantity;
          this.db
            .prepare(
              "UPDATE inventory_items SET current_quantity_base=?,updated_at=?,updated_by=?,version=version+1 WHERE id=?",
            )
            .run(after, stamp, user.id, item.itemId);
          this.db
            .prepare(
              "INSERT INTO inventory_movements(id,inventory_item_id,movement_type,quantity_base,before_quantity_base,after_quantity_base,reference_type,reference_id,created_by,created_at,note,device_id,branch_id) VALUES(?,?,'RETURN',?,?,?,?,?,?,?,?,?,?)",
            )
            .run(
              randomUUID(),
              item.itemId,
              item.quantity,
              current,
              after,
              "ORDER",
              orderId,
              user.id,
              stamp,
              reason,
              this.identity.deviceId,
              this.identity.branchId,
            );
        }
        this.financial(
          "REFUND",
          order.total,
          "ORDER",
          orderId,
          order.shiftId,
          user,
          `Voided order: ${reason}`,
          stamp,
        );
        this.db
          .prepare(
            "UPDATE orders SET status='VOIDED',updated_at=?,updated_by=?,version=version+1 WHERE id=?",
          )
          .run(stamp, user.id, orderId);
        this.db
          .prepare(
            "UPDATE print_jobs SET status='CANCELLED',error_message='Order voided' WHERE order_id=? AND status IN ('PENDING','FAILED')",
          )
          .run(orderId);
        this.audit(
          user,
          "ORDER_VOIDED",
          "order",
          orderId,
          {
            reason,
            refund: order.total,
            stockReturns: usage.length,
            voidedByUserId: user.id,
            voidedByUsername: user.username,
          },
          stamp,
        );
      })
      .immediate();
  }
  private financial(
    type: string,
    amount: number,
    referenceType: string,
    referenceId: string,
    shiftId: string | null,
    user: SessionUser,
    description: string,
    stamp: string,
  ): void {
    this.db
      .prepare(
        "INSERT INTO financial_transactions(id,transaction_type,amount,reference_type,reference_id,shift_id,created_by,created_at,description,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        type,
        amount,
        referenceType,
        referenceId,
        shiftId,
        user.id,
        stamp,
        description,
        this.identity.deviceId,
        this.identity.branchId,
      );
  }
  private audit(
    user: SessionUser,
    event: string,
    entityType: string,
    entityId: string,
    metadata: unknown,
    stamp: string,
  ): void {
    this.db
      .prepare(
        "INSERT INTO audit_logs(id,user_id,device_id,event,entity_type,entity_id,metadata_json,timestamp,branch_id) VALUES(?,?,?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        user.id,
        this.identity.deviceId,
        event,
        entityType,
        entityId,
        JSON.stringify(metadata),
        stamp,
        this.identity.branchId,
      );
  }
}
