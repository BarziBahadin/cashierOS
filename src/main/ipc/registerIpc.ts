import { ipcMain } from "electron";
import { z } from "zod";
import type { AuthService } from "../services/AuthService";
import type { OrderService } from "../services/OrderService";
import type { ShiftService } from "../services/ShiftService";
import type { MenuRepository } from "../repositories/contracts";
import type { AdminService } from "../services/AdminService";
import type { ReportExportService } from "../services/ReportExportService";
import type { BackupService } from "../services/BackupService";
import type { MediaService } from "../services/MediaService";
import type { PrinterWorker } from "../services/PrinterWorker";

const uuid = z.string().uuid();
const money = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const setupSchema = z.object({
  restaurantName: z.string().trim().min(1).max(120),
  currency: z.literal("IQD"),
  username: z.string().trim().min(3).max(50),
  displayName: z.string().trim().min(1).max(100),
  password: z.string().min(8).max(128),
  serviceBasisPoints: z.number().int().min(0).max(10_000),
});
const loginSchema = z.object({
  username: z.string().trim().min(1).max(50),
  secret: z.string().min(4).max(128),
});
const cartSchema = z
  .array(
    z.object({ productId: uuid, quantity: z.number().min(0.001).max(999) }),
  )
  .min(1)
  .max(200);
const saleSchema = z.object({
  operationId: uuid,
  shiftId: uuid,
  items: cartSchema,
  cashReceived: money,
});
const categorySchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1).max(100),
  nameAr: z.string().trim().max(100).optional(),
  nameKu: z.string().trim().max(100).optional(),
  displayOrder: z.number().int().min(0).max(10000),
  active: z.boolean(),
});
const productSchema = z.object({
  id: uuid.optional(),
  categoryId: uuid,
  name: z.string().trim().min(1).max(120),
  nameAr: z.string().trim().max(120).optional(),
  nameKu: z.string().trim().max(120).optional(),
  price: money,
  saleUnit: z.enum(["piece", "kg"]).default("piece"),
  purchaseCost: money.nullable().default(null),
  destination: z.enum(["KITCHEN", "CAFE"]),
  displayOrder: z.number().int().min(0).max(10000),
  active: z.boolean(),
  available: z.boolean(),
});
const interactionSchema = z.object({
  eventType: z.string().min(1).max(80),
  module: z.string().min(1).max(80),
  action: z.string().min(1).max(80),
  screen: z.string().max(80).optional(),
  buttonId: z.string().max(80).optional(),
  metadata: z.unknown().optional(),
});

export function registerIpc(deps: {
  auth: AuthService;
  orders: OrderService;
  shifts: ShiftService;
  menu: MenuRepository;
  admin: AdminService;
  exports: ReportExportService;
  backups: BackupService;
  media: MediaService;
  printerWorker: PrinterWorker;
}): void {
  const handle = (
    channel: string,
    fn: (...args: unknown[]) => unknown,
  ): void => {
    ipcMain.handle(channel, (_event, ...args) => fn(...args));
  };
  handle("bootstrap", () => deps.auth.bootstrap());
  handle("setup", (raw) => deps.auth.setup(setupSchema.parse(raw)));
  handle("login", (raw) => {
    const x = loginSchema.parse(raw);
    return deps.auth.login(x.username, x.secret);
  });
  handle("logout", (token) => deps.auth.logout(z.string().parse(token)));
  handle("menu", (token) => {
    deps.auth.require(z.string().parse(token), "pos.use");
    return deps.menu.snapshot();
  });
  handle("adminMenu", (token) => {
    deps.auth.require(z.string().parse(token), "menu.manage");
    return deps.menu.snapshot(true);
  });
  handle("saveCategory", (token, raw) => {
    const user = deps.auth.require(z.string().parse(token), "menu.manage");
    const input = categorySchema.parse(raw);
    const id = deps.menu.saveCategory(
      {
        ...(input.id ? { id: input.id } : {}),
        name: input.name,
        nameAr: input.nameAr ?? null,
        nameKu: input.nameKu ?? null,
        displayOrder: input.displayOrder,
        active: input.active,
      },
      user.id,
    );
    deps.auth.audit(
      user.id,
      token as string,
      "CATEGORY_SAVED",
      "category",
      id,
      input,
    );
    return id;
  });
  handle("saveProduct", (token, raw) => {
    const user = deps.auth.require(z.string().parse(token), "menu.manage");
    const input = productSchema.parse(raw);
    const id = deps.menu.saveProduct(
      {
        ...(input.id ? { id: input.id } : {}),
        categoryId: input.categoryId,
        name: input.name,
        nameAr: input.nameAr ?? null,
        nameKu: input.nameKu ?? null,
        price: input.price,
        saleUnit: input.saleUnit,
        purchaseCost: input.purchaseCost,
        destination: input.destination,
        displayOrder: input.displayOrder,
        active: input.active,
        available: input.available,
      },
      user.id,
    );
    deps.auth.audit(
      user.id,
      token as string,
      "PRODUCT_SAVED",
      "product",
      id,
      input,
    );
    return id;
  });
  handle("currentShift", (token) =>
    deps.shifts.current(
      deps.auth.require(z.string().parse(token), "shifts.use"),
    ),
  );
  handle("openShift", (token, opening) =>
    deps.shifts.open(
      deps.auth.require(z.string().parse(token), "shifts.use"),
      money.parse(opening),
    ),
  );
  handle("quote", (token, raw) => {
    deps.auth.require(z.string().parse(token), "pos.use");
    return deps.orders.quote(cartSchema.parse(raw));
  });
  handle("completeSale", (token, raw) =>
    deps.orders.complete(
      saleSchema.parse(raw),
      deps.auth.require(z.string().parse(token), "pos.use"),
    ),
  );
  handle("logInteraction", (token, raw) =>
    deps.auth.log(
      z.string().nullable().parse(token),
      interactionSchema.parse(raw),
    ),
  );
  const requireUser = (token: unknown, permission: string) =>
    deps.auth.require(z.string().parse(token), permission);
  const range = z
    .object({ from: z.string().datetime(), toExclusive: z.string().datetime() })
    .refine((x) => x.from < x.toExclusive, "Invalid date range");
  handle("dashboard", (token) => {
    requireUser(token, "accounting.manage");
    return deps.admin.dashboard();
  });
  handle("orders", (token, raw) => {
    const user = requireUser(token, "orders.read");
    return deps.admin.orders(
      raw ? range.parse(raw) : undefined,
      user.role === "CASHIER" ? user.id : undefined,
    );
  });
  handle("inventory", (token) => {
    requireUser(token, "inventory.manage");
    return deps.admin.inventory();
  });
  handle("movements", (token) => {
    requireUser(token, "inventory.manage");
    return deps.admin.movements();
  });
  const inventory = z.object({
    id: uuid.optional(),
    name: z.string().trim().min(1).max(100),
    nameKu: z.string().trim().max(100).optional(),
    unit: z.enum(["kg", "g", "liter", "ml", "piece", "box", "bottle"]),
    baseUnit: z.enum(["mg", "ml", "piece"]),
    minimumQuantityBase: money,
    purchaseCost: money,
    active: z.boolean(),
  });
  handle("saveInventory", (token, raw) => {
    const x = inventory.parse(raw);
    return deps.admin.saveInventory(
      {
        ...(x.id ? { id: x.id } : {}),
        name: x.name,
        ...(x.nameKu ? { nameKu: x.nameKu } : {}),
        unit: x.unit,
        baseUnit: x.baseUnit,
        minimumQuantityBase: x.minimumQuantityBase,
        purchaseCost: x.purchaseCost,
        active: x.active,
      },
      requireUser(token, "inventory.manage"),
    );
  });
  handle("deleteInventory", (token, itemId) =>
    deps.admin.deleteInventory(
      uuid.parse(itemId),
      requireUser(token, "inventory.manage"),
    ),
  );
  const adjustment = z.object({
    itemId: uuid,
    quantityBase: z.number().int().positive(),
    type: z.enum(["MANUAL_IN", "MANUAL_OUT", "WASTE", "CORRECTION"]),
    note: z.string().trim().min(1).max(300),
  });
  handle("adjustInventory", (token, raw) =>
    deps.admin.adjustInventory(
      adjustment.parse(raw),
      requireUser(token, "inventory.manage"),
    ),
  );
  handle("purchases", (token) => {
    requireUser(token, "inventory.manage");
    return deps.admin.purchases();
  });
  const purchase = z.object({
    supplierName: z.string().trim().max(100).optional(),
    purchasedAt: z.string().datetime(),
    items: z
      .array(
        z.object({
          inventoryItemId: uuid,
          quantityBase: z.number().int().positive(),
          lineTotal: money.positive(),
        }),
      )
      .min(1)
      .max(200),
  });
  handle("createPurchase", (token, raw) => {
    const x = purchase.parse(raw);
    return deps.admin.createPurchase(
      {
        ...(x.supplierName ? { supplierName: x.supplierName } : {}),
        purchasedAt: x.purchasedAt,
        items: x.items,
      },
      requireUser(token, "inventory.manage"),
    );
  });
  handle("accounting", (token, raw) => {
    requireUser(token, "accounting.manage");
    return deps.admin.accounting(range.parse(raw));
  });
  const cashEntry = z.object({
    type: z.enum(["EXPENSE", "CASH_IN", "CASH_OUT"]),
    amount: money.positive(),
    description: z.string().trim().min(1).max(300),
    shiftId: uuid.optional(),
  });
  handle("createCashEntry", (token, raw) => {
    const x = cashEntry.parse(raw);
    return deps.admin.createCashEntry(
      {
        ...(x.shiftId ? { shiftId: x.shiftId } : {}),
        type: x.type,
        amount: x.amount,
        description: x.description,
      },
      requireUser(token, "accounting.manage"),
    );
  });
  handle("shifts", (token) => {
    const user = requireUser(token, "shifts.use");
    return deps.admin.shifts(user.role === "CASHIER" ? user.id : undefined);
  });
  handle("shiftCosts", (token, id) =>
    deps.admin.shiftCosts(uuid.parse(id), requireUser(token, "shifts.use")),
  );
  handle("closeShift", (token, raw) =>
    deps.admin.closeShift(
      z
        .object({
          shiftId: uuid,
          actualCash: money,
          costs: z
            .array(z.object({ productId: uuid, purchaseCost: money }))
            .max(10000)
            .default([]),
        })
        .parse(raw),
      requireUser(token, "shifts.use"),
    ),
  );
  handle("users", (token) => {
    requireUser(token, "users.manage");
    return deps.admin.users();
  });
  const user = z.object({
    id: uuid.optional(),
    username: z.string().trim().min(3).max(50),
    displayName: z.string().trim().min(1).max(100),
    role: z.enum(["ADMIN", "CASHIER"]),
    password: z.string().min(8).max(128).optional(),
    pin: z
      .string()
      .regex(/^\d{4,8}$/)
      .optional(),
    active: z.boolean(),
  });
  handle("saveUser", (token, raw) => {
    const x = user.parse(raw);
    return deps.admin.saveUser(
      {
        ...(x.id ? { id: x.id } : {}),
        ...(x.password ? { password: x.password } : {}),
        ...(x.pin ? { pin: x.pin } : {}),
        username: x.username,
        displayName: x.displayName,
        role: x.role,
        active: x.active,
      },
      requireUser(token, "users.manage"),
    );
  });
  handle("setUserPermission", (token, userId, permission, allowed) =>
    deps.admin.setUserPermission(
      uuid.parse(userId),
      z.string().min(1).max(100).parse(permission),
      z.boolean().parse(allowed),
      requireUser(token, "users.manage"),
    ),
  );
  handle("printers", (token) => {
    requireUser(token, "printers.manage");
    return deps.admin.printers();
  });
  const printer = z.object({
    id: uuid.optional(),
    name: z.string().trim().min(1).max(100),
    printerType: z.enum(["CASHIER", "KITCHEN", "CAFE"]),
    connectionType: z.enum(["WINDOWS", "TCP"]),
    connectionJson: z.string().max(1000),
    active: z.boolean(),
  });
  handle("savePrinter", (token, raw) => {
    const x = printer.parse(raw);
    return deps.admin.savePrinter(
      {
        ...(x.id ? { id: x.id } : {}),
        name: x.name,
        printerType: x.printerType,
        connectionType: x.connectionType,
        connectionJson: x.connectionJson,
        active: x.active,
      },
      requireUser(token, "printers.manage"),
    );
  });
  handle("deletePrinter", (token, id) =>
    deps.admin.deletePrinter(
      uuid.parse(id),
      requireUser(token, "printers.manage"),
    ),
  );
  handle("printJobs", (token) => {
    requireUser(token, "printers.manage");
    return deps.admin.printJobs();
  });
  handle("retryPrintJob", (token, id) =>
    deps.admin.retryPrintJob(
      uuid.parse(id),
      requireUser(token, "printers.manage"),
    ),
  );
  handle("testPrinter", async (token, id) => {
    const actor = requireUser(token, "printers.manage"),
      printerId = uuid.parse(id);
    await deps.printerWorker.test(printerId);
    deps.auth.audit(
      actor.id,
      String(token),
      "PRINTER_TEST_SUCCEEDED",
      "printer",
      printerId,
      {},
    );
    return undefined;
  });
  handle("logs", (token, type) => {
    const parsed = z.enum(["audit", "system"]).parse(type);
    requireUser(token, parsed === "audit" ? "audit.read" : "logs.read");
    return deps.admin.logs(parsed);
  });
  handle("getSettings", (token) => {
    requireUser(token, "settings.manage");
    return deps.admin.settings();
  });
  handle("updateSetting", (token, key, value) =>
    deps.admin.updateSetting(
      z.string().min(1).max(100).parse(key),
      value,
      requireUser(token, "settings.manage"),
    ),
  );
  const requireReports = (token: unknown) => {
    const user = deps.auth.require(z.string().parse(token));
    if (
      !user.permissions.includes("reports.read") &&
      !user.permissions.includes("accounting.manage")
    )
      throw new Error("Permission denied");
    return user;
  };
  handle("report", (token, raw) => {
    requireReports(token);
    return deps.admin.report(range.parse(raw));
  });
  handle("exportReport", async (token, raw) => {
    const actor = requireReports(token);
    const input = z
      .object({ range, format: z.enum(["PDF", "XLSX"]) })
      .parse(raw);
    const path = await deps.exports.export(
      deps.admin.report(input.range),
      input.format,
    );
    if (path)
      deps.auth.audit(
        actor.id,
        String(token),
        `${input.format}_EXPORTED`,
        "report",
        null,
        { path, range: input.range },
      );
    return path;
  });
  handle("backups", (token) => {
    requireUser(token, "backup.manage");
    return deps.backups.list();
  });
  handle("createBackup", (token) =>
    deps.backups.create(requireUser(token, "backup.manage")),
  );
  handle("createUsbBackup", (token) =>
    deps.backups.createUsb(requireUser(token, "backup.manage")),
  );
  handle("recipe", (token, productId) => {
    requireUser(token, "menu.manage");
    return deps.admin.recipe(uuid.parse(productId));
  });
  handle("saveRecipe", (token, productId, raw) =>
    deps.admin.saveRecipe(
      uuid.parse(productId),
      z
        .array(
          z.object({
            inventoryItemId: uuid,
            quantityBase: z.number().int().positive(),
          }),
        )
        .max(100)
        .parse(raw),
      requireUser(token, "menu.manage"),
    ),
  );
  handle("uploadProductImage", async (token, productId, data) => {
    const id = uuid.parse(productId),
      actor = requireUser(token, "menu.manage");
    const reference = await deps.media.productImage(
      id,
      z.instanceof(ArrayBuffer).parse(data),
      actor,
    );
    deps.auth.audit(
      actor.id,
      String(token),
      "PRODUCT_IMAGE_UPDATED",
      "product",
      id,
      { reference },
    );
    return reference;
  });
  handle("removeProductImage", async (token, productId) => {
    const id = uuid.parse(productId),
      actor = requireUser(token, "menu.manage");
    await deps.media.removeProductImage(id, actor);
    deps.auth.audit(
      actor.id,
      String(token),
      "PRODUCT_IMAGE_REMOVED",
      "product",
      id,
      {},
    );
  });
  handle("reprintOrder", (token, orderId) =>
    deps.admin.reprintOrder(
      uuid.parse(orderId),
      requireUser(token, "orders.reprint"),
    ),
  );
  handle("voidOrder", async (token, orderId, reason, secret) => {
    const user = await deps.auth.authorizeAction(
      z.string().parse(token),
      z.string().min(4).max(128).parse(secret),
      "orders.void",
    );
    return deps.admin.voidOrder(
      uuid.parse(orderId),
      z.string().trim().min(3).max(300).parse(reason),
      user,
    );
  });
  handle("restoreBackup", async (token, secret) =>
    deps.backups.restore(
      await deps.auth.reauthorize(
        z.string().parse(token),
        z.string().min(4).max(128).parse(secret),
        "backup.manage",
      ),
    ),
  );
  handle("resetTransactionalData", async (token, secret) => {
    const actor = await deps.auth.reauthorize(
      z.string().parse(token),
      z.string().min(4).max(128).parse(secret),
      "backup.manage",
    );
    const backup = await deps.backups.create(actor, "EMERGENCY");
    deps.admin.resetTransactionalData(actor);
    return backup;
  });
}
