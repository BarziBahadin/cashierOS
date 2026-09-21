export type UUID = string;
export type RoleName = "ADMIN" | "CASHIER";
export type OrderStatus = "DRAFT" | "PAID" | "VOIDED";
export type PrinterType = "CASHIER" | "KITCHEN" | "CAFE";
export type PrintJobStatus =
  "PENDING" | "PRINTING" | "PRINTED" | "FAILED" | "CANCELLED";

export interface SessionUser {
  id: UUID;
  username: string;
  displayName: string;
  role: RoleName;
  permissions: string[];
}

export interface Category {
  id: UUID;
  name: string;
  nameAr: string | null;
  nameKu: string | null;
  displayOrder: number;
  active: boolean;
}

export interface Product {
  id: UUID;
  categoryId: UUID;
  name: string;
  nameAr: string | null;
  nameKu: string | null;
  price: number;
  saleUnit?: "piece" | "kg";
  purchaseCost?: number | null;
  imagePath: string | null;
  destination: Exclude<PrinterType, "CASHIER">;
  active: boolean;
  available: boolean;
  displayOrder: number;
}

export interface CartLine {
  productId: UUID;
  quantity: number;
}

export interface SaleQuote {
  subtotal: number;
  servicePercentageBasisPoints: number;
  serviceAmount: number;
  total: number;
}

export interface CompleteSaleInput {
  operationId: UUID;
  shiftId: UUID;
  items: CartLine[];
  cashReceived: number;
}

export interface CompletedSale extends SaleQuote {
  id: UUID;
  orderNumber: number;
  cashReceived: number;
  changeGiven: number;
  createdAt: string;
}

export interface ReceiptPrintData extends SaleQuote {
  orderNumber: number;
  createdAt: string;
  cash: number;
  change: number;
  items: Array<{
    name: string;
    nameKu: string | null;
    quantity: number;
    saleUnit?: "piece" | "kg";
    unitPrice: number;
  }>;
}

export interface BootstrapState {
  setupRequired: boolean;
  restaurantName: string;
  currency: string;
}

export interface MenuSnapshot {
  categories: Category[];
  products: Product[];
}

export interface CashierApi {
  bootstrap(): Promise<BootstrapState>;
  setup(input: {
    restaurantName: string;
    currency: "IQD";
    username: string;
    displayName: string;
    password: string;
    serviceBasisPoints: number;
  }): Promise<void>;
  login(input: {
    username: string;
    secret: string;
  }): Promise<{ token: string; user: SessionUser }>;
  logout(token: string): Promise<void>;
  menu(token: string): Promise<MenuSnapshot>;
  adminMenu(token: string): Promise<MenuSnapshot>;
  saveCategory(
    token: string,
    input: {
      id?: UUID;
      name: string;
      nameAr?: string;
      nameKu?: string;
      displayOrder: number;
      active: boolean;
    },
  ): Promise<UUID>;
  saveProduct(
    token: string,
    input: {
      id?: UUID;
      categoryId: UUID;
      name: string;
      nameAr?: string;
      nameKu?: string;
      price: number;
      saleUnit?: "piece" | "kg";
      purchaseCost?: number | null;
      destination: "KITCHEN" | "CAFE";
      displayOrder: number;
      active: boolean;
      available: boolean;
    },
  ): Promise<UUID>;
  currentShift(
    token: string,
  ): Promise<{ id: UUID; openingCash: number; openedAt: string } | null>;
  openShift(
    token: string,
    openingCash: number,
  ): Promise<{ id: UUID; openingCash: number; openedAt: string }>;
  quote(token: string, items: CartLine[]): Promise<SaleQuote>;
  completeSale(token: string, input: CompleteSaleInput): Promise<CompletedSale>;
  logInteraction(
    token: string | null,
    input: {
      eventType: string;
      module: string;
      action: string;
      screen?: string;
      buttonId?: string;
      metadata?: unknown;
    },
  ): Promise<void>;
  dashboard(token: string): Promise<DashboardData>;
  orders(token: string, range?: DateRange): Promise<OrderRow[]>;
  inventory(token: string): Promise<InventoryRow[]>;
  movements(token: string): Promise<MovementRow[]>;
  saveInventory(
    token: string,
    input: {
      id?: UUID;
      name: string;
      nameKu?: string;
      unit: string;
      baseUnit: "mg" | "ml" | "piece";
      minimumQuantityBase: number;
      purchaseCost: number;
      active: boolean;
    },
  ): Promise<UUID>;
  deleteInventory(token: string, itemId: UUID): Promise<void>;
  adjustInventory(
    token: string,
    input: {
      itemId: UUID;
      quantityBase: number;
      type: "MANUAL_IN" | "MANUAL_OUT" | "WASTE" | "CORRECTION";
      note: string;
    },
  ): Promise<void>;
  purchases(token: string): Promise<PurchaseRow[]>;
  createPurchase(
    token: string,
    input: {
      supplierName?: string;
      purchasedAt: string;
      items: Array<{
        inventoryItemId: UUID;
        quantityBase: number;
        lineTotal: number;
      }>;
    },
  ): Promise<UUID>;
  accounting(token: string, range: DateRange): Promise<AccountingData>;
  createCashEntry(
    token: string,
    input: {
      type: "EXPENSE" | "CASH_IN" | "CASH_OUT";
      amount: number;
      description: string;
      shiftId?: UUID;
    },
  ): Promise<UUID>;
  shifts(token: string): Promise<ShiftRow[]>;
  shiftCosts(
    token: string,
    shiftId: UUID,
  ): Promise<
    Array<{
      productId: string;
      name: string;
      saleUnit: "piece" | "kg";
      quantity: number;
      sellingPrice: number;
      purchaseCost: number | null;
    }>
  >;
  closeShift(
    token: string,
    input: {
      shiftId: UUID;
      actualCash: number;
      costs?: Array<{ productId: string; purchaseCost: number }>;
    },
  ): Promise<void>;
  users(token: string): Promise<UserRow[]>;
  saveUser(
    token: string,
    input: {
      id?: UUID;
      username: string;
      displayName: string;
      role: "ADMIN" | "CASHIER";
      password?: string;
      pin?: string;
      active: boolean;
    },
  ): Promise<UUID>;
  setUserPermission(
    token: string,
    userId: UUID,
    permission: string,
    allowed: boolean,
  ): Promise<void>;
  printers(token: string): Promise<PrinterRow[]>;
  savePrinter(
    token: string,
    input: {
      id?: UUID;
      name: string;
      printerType: "CASHIER" | "KITCHEN" | "CAFE";
      connectionType: "WINDOWS" | "TCP";
      connectionJson: string;
      active: boolean;
    },
  ): Promise<UUID>;
  deletePrinter(token: string, id: UUID): Promise<void>;
  printJobs(token: string): Promise<PrintJobRow[]>;
  retryPrintJob(token: string, id: UUID): Promise<void>;
  testPrinter(token: string, id: UUID): Promise<void>;
  logs(token: string, type: "audit" | "system"): Promise<LogRow[]>;
  getSettings(token: string): Promise<Record<string, unknown>>;
  updateSetting(token: string, key: string, value: unknown): Promise<void>;
  report(token: string, range: DateRange): Promise<ReportData>;
  exportReport(
    token: string,
    input: { range: DateRange; format: "PDF" | "XLSX" },
  ): Promise<string | null>;
  backups(token: string): Promise<BackupRow[]>;
  createBackup(token: string): Promise<BackupRow>;
  createUsbBackup(token: string): Promise<BackupRow | null>;
  recipe(
    token: string,
    productId: UUID,
  ): Promise<
    Array<{
      inventoryItemId: UUID;
      inventoryName: string;
      quantityBase: number;
      baseUnit: string;
    }>
  >;
  saveRecipe(
    token: string,
    productId: UUID,
    items: Array<{ inventoryItemId: UUID; quantityBase: number }>,
  ): Promise<void>;
  uploadProductImage(
    token: string,
    productId: UUID,
    data: ArrayBuffer,
  ): Promise<string>;
  removeProductImage(token: string, productId: UUID): Promise<void>;
  reprintOrder(token: string, orderId: UUID): Promise<ReceiptPrintData>;
  voidOrder(
    token: string,
    orderId: UUID,
    reason: string,
    secret: string,
  ): Promise<void>;
  restoreBackup(token: string, adminSecret: string): Promise<void>;
  resetTransactionalData(
    token: string,
    adminSecret: string,
  ): Promise<BackupRow>;
}

export type {
  DashboardData,
  OrderRow,
  InventoryRow,
  MovementRow,
  PurchaseRow,
  AccountingData,
  ShiftRow,
  UserRow,
  PrinterRow,
  PrintJobRow,
  LogRow,
  BackupRow,
  ReportData,
  DateRange,
} from "./admin";
import type {
  AccountingData,
  BackupRow,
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
} from "./admin";
