import type { UUID } from "./domain";

export interface DashboardData {
  todaySales: number;
  todayService: number;
  todayOrders: number;
  openShifts: number;
  failedPrintJobs: number;
  lowStockItems: number;
  setup: {
    categories: number;
    products: number;
    printers: number;
    inventoryItems: number;
  };
  recentOrders: Array<{
    id: UUID;
    orderNumber: number;
    total: number;
    status: string;
    cashier: string;
    createdAt: string;
  }>;
}
export interface OrderRow {
  id: UUID;
  orderNumber: number;
  cashier: string;
  shiftId: UUID;
  subtotal: number;
  serviceAmount: number;
  total: number;
  cashReceived: number;
  changeGiven: number;
  status: string;
  createdAt: string;
  items: number;
}
export interface InventoryRow {
  id: UUID;
  name: string;
  nameKu: string | null;
  unit: string;
  baseUnit: "mg" | "ml" | "piece";
  currentQuantityBase: number;
  minimumQuantityBase: number;
  purchaseCost: number;
  active: boolean;
}
export interface MovementRow {
  id: UUID;
  itemName: string;
  itemNameKu: string | null;
  movementType: string;
  quantityBase: number;
  beforeQuantityBase: number;
  afterQuantityBase: number;
  referenceType: string;
  note: string | null;
  createdAt: string;
  actor: string;
}
export interface PurchaseRow {
  id: UUID;
  supplierName: string | null;
  total: number;
  purchasedAt: string;
  actor: string;
  itemCount: number;
}
export interface AccountingData {
  sales: number;
  service: number;
  purchases: number;
  expenses: number;
  cashIn: number;
  cashOut: number;
  result: number;
  transactions: Array<{
    id: UUID;
    type: string;
    amount: number;
    description: string;
    createdAt: string;
    actor: string;
  }>;
}
export interface ShiftRow {
  id: UUID;
  cashier: string;
  status: string;
  openedAt: string;
  openingCash: number;
  closedAt: string | null;
  expectedCash: number | null;
  actualCash: number | null;
  difference: number | null;
}
export interface UserRow {
  id: UUID;
  username: string;
  displayName: string;
  role: "ADMIN" | "CASHIER";
  active: boolean;
  permissions: string[];
}
export interface PrinterRow {
  id: UUID;
  name: string;
  printerType: "CASHIER" | "KITCHEN" | "CAFE";
  connectionType: string;
  connectionJson: string;
  active: boolean;
  lastSuccessfulPrintAt: string | null;
  pending: number;
  failed: number;
}
export interface PrintJobRow {
  id: UUID;
  orderNumber: number;
  printerType: string;
  jobType: string;
  status: string;
  attemptCount: number;
  createdAt: string;
  errorMessage: string | null;
}
export interface LogRow {
  id: UUID;
  timestamp: string;
  user: string | null;
  event: string;
  module?: string;
  entityType: string | null;
  entityId: string | null;
  metadata: string;
}
export interface BackupRow {
  id: UUID;
  backupType: string;
  path: string;
  status: string;
  sizeBytes: number | null;
  createdAt: string;
  verifiedAt: string | null;
  errorMessage: string | null;
}
export interface ReportData {
  profitability: {
    cost: number;
    expenses: number;
    missingCosts: number;
    grossProfit: number | null;
    netProfit: number | null;
    margin: number | null;
    roi: number | null;
  };
  summary: {
    orders: number;
    sales: number;
    service: number;
    averageOrder: number;
  };
  orders: OrderRow[];
  products: Array<{
    productId: string;
    name: string;
    saleUnit: "piece" | "kg";
    quantity: number;
    sales: number;
    cost: number;
    profit: number;
    missingCosts: number;
  }>;
  categories: Array<{
    name: string;
    saleUnit: "piece" | "kg";
    quantity: number;
    sales: number;
  }>;
  inventory: Array<{
    item: string;
    type: string;
    quantityBase: number;
    createdAt: string;
  }>;
  purchases: PurchaseRow[];
  shifts: ShiftRow[];
  financial: Array<{
    type: string;
    amount: number;
    description: string;
    createdAt: string;
  }>;
}
export interface DateRange {
  from: string;
  toExclusive: string;
}
