import { lineAmount } from "../../shared/calculations";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Ban,
  Boxes,
  DatabaseBackup,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LockKeyhole,
  PackagePlus,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  ScrollText,
  SlidersHorizontal,
  Trash2,
  Usb,
  X,
} from "lucide-react";
import type {
  BackupRow,
  DashboardData,
  InventoryRow,
  LogRow,
  OrderRow,
  PrinterRow,
  PrintJobRow,
  ReceiptPrintData,
  ReportData,
  ShiftRow,
  UserRow,
} from "../../shared/domain";
import { formatReceiptDate } from "../../shared/format";
import { appAlert, appConfirm, appPrompt } from "./dialogs";
import { errorMessage, formatIQD } from "./lib";
import { useI18n } from "./i18n";

export type AdminScreen =
  | "dashboard"
  | "orders"
  | "inventory"
  | "reports"
  | "users"
  | "printers"
  | "systemLogs"
  | "auditLogs"
  | "backup"
  | "settings"
  | "shift";
const range = () => {
  const to = new Date();
  to.setHours(24, 0, 0, 0);
  const from = new Date(to);
  from.setDate(from.getDate() - 30);
  return { from: from.toISOString(), toExclusive: to.toISOString() };
};
const localDateTimeValue = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};
function useData<T>(load: () => Promise<T>, initial: T) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setData(await load());
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [load]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return { data, error, refresh };
}
const Head = ({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) => {
  const { t } = useI18n();
  return (
    <header className="page-title">
      <div>
        <p className="eyebrow">{t("ADMINISTRATION")}</p>
        <h1>{t(title)}</h1>
        <p>{t(subtitle)}</p>
      </div>
      {action}
    </header>
  );
};
const ErrorBanner = ({ message }: { message: string }) =>
  message ? <p className="error banner admin-banner">{message}</p> : null;
const Money = ({ value }: { value: number }) => <>{formatIQD(value)}</>;

export function AdminScreens({
  screen,
  token,
  isAdmin,
  canManageAccounting,
  canUseDrawers,
  restaurant,
}: {
  screen: AdminScreen;
  token: string;
  isAdmin: boolean;
  canManageAccounting: boolean;
  canUseDrawers: boolean;
  restaurant: string;
}) {
  switch (screen) {
    case "dashboard":
      return <Dashboard token={token} />;
    case "orders":
      return <Orders token={token} restaurant={restaurant} />;
    case "inventory":
      return <Inventory token={token} />;
    case "reports":
      return (
        <Reports
          token={token}
          canManageAccounting={canManageAccounting}
          canUseDrawers={canUseDrawers}
        />
      );
    case "users":
      return <Users token={token} />;
    case "printers":
      return <Printers token={token} />;
    case "systemLogs":
      return <Logs token={token} type="system" />;
    case "auditLogs":
      return <Logs token={token} type="audit" />;
    case "backup":
      return <Backups token={token} isAdmin={isAdmin} />;
    case "settings":
      return <Settings token={token} />;
    case "shift":
      return <Shifts token={token} />;
  }
}
function Dashboard({ token }: { token: string }) {
  const { t } = useI18n();
  const load = useCallback(() => window.cashierOS.dashboard(token), [token]);
  const { data, error } = useData<DashboardData>(load, {
    todaySales: 0,
    todayService: 0,
    todayOrders: 0,
    openShifts: 0,
    failedPrintJobs: 0,
    lowStockItems: 0,
    setup: { categories: 0, products: 0, printers: 0, inventoryItems: 0 },
    recentOrders: [],
  });
  return (
    <Page>
      <Head
        title="Dashboard"
        subtitle="Today’s restaurant activity at a glance."
      />
      <ErrorBanner message={error} />
      {(data.setup.categories === 0 ||
        data.setup.products === 0 ||
        data.setup.printers < 3) && (
        <section className="setup-checklist">
          <div>
            <p className="eyebrow">{t("FIRST-RUN CHECKLIST")}</p>
            <h2>{t("Finish restaurant setup")}</h2>
            <p>
              {t(
                "Use the matching sidebar modules; no configuration files are required.",
              )}
            </p>
          </div>
          <ol>
            <li className={data.setup.categories ? "done" : ""}>
              {t("Create menu categories")}
            </li>
            <li className={data.setup.products ? "done" : ""}>
              {t("Add menu items and routes")}
            </li>
            <li className={data.setup.inventoryItems ? "done" : ""}>
              {t("Add inventory and recipes if used")}
            </li>
            <li className={data.setup.printers >= 3 ? "done" : ""}>
              {t("Configure Cashier, Kitchen and Cafe printers")}
            </li>
            <li className={data.openShifts ? "done" : ""}>
              {t("Open a cash drawer with opening cash")}
            </li>
          </ol>
        </section>
      )}
      <div className="metric-grid">
        <Metric
          label="Sales today"
          value={<Money value={data.todaySales} />}
          tone="green"
        />
        <Metric
          label="Service today"
          value={<Money value={data.todayService} />}
        />
        <Metric label="Paid orders" value={data.todayOrders} />
        <Metric label="Open cash drawers" value={data.openShifts} />
        <Metric
          label="Failed prints"
          value={data.failedPrintJobs}
          tone={data.failedPrintJobs ? "red" : ""}
        />
        <Metric
          label="Low stock"
          value={data.lowStockItems}
          tone={data.lowStockItems ? "red" : ""}
        />
      </div>
      <DataTable
        heads={["Order", "Cashier", "Status", "Total", "Time"]}
        rows={data.recentOrders.map((x) => [
          <>#{x.orderNumber}</>,
          x.cashier,
          <Status value={x.status} />,
          <Money value={x.total} />,
          new Date(x.createdAt).toLocaleString(),
        ])}
      />
    </Page>
  );
}
function Orders({ token, restaurant }: { token: string; restaurant: string }) {
  const { t, name, language } = useI18n();
  const load = useCallback(() => window.cashierOS.orders(token), [token]);
  const { data, error } = useData<OrderRow[]>(load, []);
  const [receipt, setReceipt] = useState<ReceiptPrintData | null>(null);
  async function reprint(id: string) {
    try {
      setReceipt(await window.cashierOS.reprintOrder(token, id));
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  async function voidOrder(id: string) {
    const reason = await appPrompt("Reason for voiding this paid order");
    if (!reason) return;
    if (
      !(await appConfirm(
        "Void this order and create compensating cash and stock records?",
      ))
    )
      return;
    const secret = await appPrompt("Enter your password or PIN");
    if (!secret) return;
    try {
      await window.cashierOS.voidOrder(token, id, reason, secret);
      await load();
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  return (
    <Page>
      <Head title="Orders" subtitle="Immutable paid-order and cash history." />
      <ErrorBanner message={error} />
      <DataTable
        heads={[
          "Order",
          "Cashier",
          "Items",
          "Subtotal",
          "Service",
          "Total",
          "Status",
          "Time",
          "Action",
        ]}
        rows={data.map((x) => [
          <>#{x.orderNumber}</>,
          x.cashier,
          x.items,
          <Money value={x.subtotal} />,
          <Money value={x.serviceAmount} />,
          <Money value={x.total} />,
          <Status value={x.status} />,
          new Date(x.createdAt).toLocaleString(),
          <div className="row-actions">
            <button className="table-action" onClick={() => void reprint(x.id)}>
              <Printer size={15} aria-hidden="true" />
              {t("Reprint")}
            </button>
            {x.status === "PAID" && (
              <button
                className="table-action danger"
                onClick={() => void voidOrder(x.id)}
              >
                <Ban size={15} aria-hidden="true" />
                {t("Void")}
              </button>
            )}
          </div>,
        ])}
      />
      {receipt && (
        <div className="modal-backdrop receipt-backdrop">
          <section className="receipt-dialog" aria-modal="true" role="dialog">
            <div className="receipt-sheet">
              <header className="receipt-heading">
                <div className="receipt-topline">
                  <b className="receipt-order-number">
                    <small>{t("Order")}</small> #{receipt.orderNumber}
                  </b>
                  <h2>{restaurant}</h2>
                </div>
                <p>{t("Cash receipt")}</p>
              </header>
              <div className="receipt-meta">
                <span>{t("Date")}</span>
                <b>{formatReceiptDate(receipt.createdAt)}</b>
              </div>
              <div className="receipt-lines">
                {receipt.items.map((line, index) => (
                  <div key={`${line.name}-${index}`}>
                    <span className="receipt-item-name">
                      <span>
                        {line.quantity} {line.saleUnit === "kg" ? t("kg") : "×"}{" "}
                        {name(line)}
                      </span>
                      {line.nameKu && language === "en" && (
                        <small lang="ckb" dir="rtl">
                          {line.nameKu}
                        </small>
                      )}
                    </span>
                    <b>
                      {formatIQD(lineAmount(line.unitPrice, line.quantity))}
                    </b>
                  </div>
                ))}
              </div>
              <div className="receipt-totals">
                <span>
                  {t("Subtotal")} <b>{formatIQD(receipt.subtotal)}</b>
                </span>
                {receipt.serviceAmount > 0 && (
                  <span>
                    {t("Service")} <b>{formatIQD(receipt.serviceAmount)}</b>
                  </span>
                )}
                <span className="grand-total">
                  {t("Total")} <b>{formatIQD(receipt.total)}</b>
                </span>
              </div>
              <p className="receipt-thanks">{t("Thank you")}</p>
            </div>
            <div className="receipt-actions">
              <button onClick={() => setReceipt(null)}>
                <X size={17} aria-hidden="true" />
                {t("Close")}
              </button>
              <button className="primary" onClick={() => window.print()}>
                <Printer size={17} aria-hidden="true" />
                {t("Print")}
              </button>
            </div>
          </section>
        </div>
      )}
    </Page>
  );
}
function Inventory({ token }: { token: string }) {
  const { t, name, language } = useI18n();
  const load = useCallback(() => window.cashierOS.inventory(token), [token]);
  const { data, error, refresh } = useData<InventoryRow[]>(load, []);
  const [view, setView] = useState<"stock" | "movements">("stock");
  const [editing, setEditing] = useState<InventoryRow | "new" | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState("piece");
  const [adjusting, setAdjusting] = useState<InventoryRow | null>(null);
  const [adjustmentError, setAdjustmentError] = useState("");
  const [adjustmentSaving, setAdjustmentSaving] = useState(false);
  const moves = useData(
    useCallback(() => window.cashierOS.movements(token), [token]),
    [],
  );
  const selectedItem = editing === "new" ? null : editing;
  const baseUnit =
    selectedUnit === "kg" || selectedUnit === "g"
      ? "mg"
      : selectedUnit === "liter" || selectedUnit === "ml"
        ? "ml"
        : "piece";
  function openEditor(item: InventoryRow | "new") {
    setDialogError("");
    setSelectedUnit(item === "new" ? "piece" : item.unit);
    setEditing(item);
  }
  function closeEditor() {
    if (saving) return;
    setEditing(null);
    setDialogError("");
  }
  async function saveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setDialogError("");
    try {
      await window.cashierOS.saveInventory(token, {
        ...(selectedItem ? { id: selectedItem.id } : {}),
        name: String(form.get("name")),
        nameKu: String(form.get("nameKu") || ""),
        unit: selectedUnit,
        baseUnit,
        minimumQuantityBase: Number(form.get("minimumQuantityBase")),
        purchaseCost: Number(form.get("purchaseCost")),
        active: form.get("active") === "on",
      });
      setEditing(null);
      await refresh();
    } catch (e) {
      setDialogError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  async function saveAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adjusting) return;
    const form = new FormData(event.currentTarget);
    setAdjustmentSaving(true);
    setAdjustmentError("");
    try {
      await window.cashierOS.adjustInventory(token, {
        itemId: adjusting.id,
        type: form.get("type") as
          "MANUAL_IN" | "MANUAL_OUT" | "WASTE" | "CORRECTION",
        quantityBase: Number(form.get("quantityBase")),
        note: String(form.get("note")),
      });
      setAdjusting(null);
      await refresh();
      await moves.refresh();
    } catch (e) {
      setAdjustmentError(errorMessage(e));
    } finally {
      setAdjustmentSaving(false);
    }
  }
  async function deleteItem(item: InventoryRow) {
    if (
      !(await appConfirm(
        t("Delete “{name}”? Its movement and purchase history will be kept.", {
          name: name(item),
        }),
      ))
    )
      return;
    try {
      await window.cashierOS.deleteInventory(token, item.id);
      await refresh();
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  return (
    <Page>
      <Head
        title="Inventory"
        subtitle="Every stock change is backed by a movement."
        action={
          <div className="actions">
            <button
              onClick={() => setView(view === "stock" ? "movements" : "stock")}
            >
              {view === "stock" ? (
                <ScrollText size={16} aria-hidden="true" />
              ) : (
                <Boxes size={16} aria-hidden="true" />
              )}
              {t(view === "stock" ? "View movements" : "View stock")}
            </button>
            <button className="primary" onClick={() => openEditor("new")}>
              <Plus size={17} aria-hidden="true" />
              {t("Item")}
            </button>
          </div>
        }
      />
      <ErrorBanner message={error || moves.error} />
      {view === "stock" ? (
        <DataTable
          heads={[
            "Item",
            "Unit",
            "On hand",
            "Minimum",
            "Cost",
            "State",
            "Action",
          ]}
          rows={data.map((x) => [
            <>
              <b>{name(x)}</b>
              {x.nameKu && language === "en" && (
                <span className="sorani-name" lang="ckb" dir="rtl">
                  {x.nameKu}
                </span>
              )}
            </>,
            x.unit,
            `${x.currentQuantityBase} ${x.baseUnit}`,
            `${x.minimumQuantityBase} ${x.baseUnit}`,
            <Money value={x.purchaseCost} />,
            x.currentQuantityBase <= x.minimumQuantityBase ? (
              <Status value="LOW" />
            ) : (
              <Status value="OK" />
            ),
            <div className="row-actions">
              <button
                className="table-action"
                onClick={() => {
                  setAdjustmentError("");
                  setAdjusting(x);
                }}
              >
                <SlidersHorizontal size={15} aria-hidden="true" />
                {t("Adjust")}
              </button>
              <button className="table-action" onClick={() => openEditor(x)}>
                <Pencil size={15} aria-hidden="true" />
                {t("Edit")}
              </button>
              <button
                className="table-action danger"
                onClick={() => void deleteItem(x)}
              >
                <Trash2 size={15} aria-hidden="true" />
                {t("Delete")}
              </button>
            </div>,
          ])}
        />
      ) : (
        <DataTable
          heads={[
            "Time",
            "Item",
            "Type",
            "Change",
            "Before",
            "After",
            "Actor",
            "Note",
          ]}
          rows={moves.data.map((x) => [
            new Date(x.createdAt).toLocaleString(),
            name({ name: x.itemName, nameKu: x.itemNameKu }),
            x.movementType,
            x.quantityBase,
            x.beforeQuantityBase,
            x.afterQuantityBase,
            x.actor,
            x.note || "—",
          ])}
        />
      )}
      {editing && (
        <div className="modal-backdrop">
          <section className="modal" aria-modal="true" role="dialog">
            <header>
              <div>
                <h2>
                  {t(
                    selectedItem ? "Edit inventory item" : "New inventory item",
                  )}
                </h2>
                <small>
                  {t("Stock quantities are stored in the shown base unit.")}
                </small>
              </div>
              <button
                className="icon-button"
                onClick={closeEditor}
                aria-label={t("Close inventory editor")}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <form className="form-grid" onSubmit={saveItem}>
              <label>
                {t("Ingredient name")}
                <input
                  name="name"
                  defaultValue={selectedItem?.name ?? ""}
                  maxLength={100}
                  required
                  autoFocus
                />
              </label>
              <label>
                {t("Kurdish name (Sorani)")} <small>{t("optional")}</small>
                <input
                  name="nameKu"
                  lang="ckb"
                  dir="rtl"
                  defaultValue={selectedItem?.nameKu ?? ""}
                  maxLength={100}
                />
              </label>
              <label>
                {t("Unit")}
                <select
                  name="unit"
                  value={selectedUnit}
                  onChange={(event) => setSelectedUnit(event.target.value)}
                >
                  <option value="kg">{t("Kilogram")} (kg)</option>
                  <option value="g">{t("Gram")} (g)</option>
                  <option value="liter">{t("Liter")}</option>
                  <option value="ml">{t("Milliliter")} (ml)</option>
                  <option value="piece">{t("Piece")}</option>
                  <option value="box">{t("Box")}</option>
                  <option value="bottle">{t("Bottle")}</option>
                </select>
              </label>
              <label>
                {t("Base unit")}
                <input value={baseUnit} readOnly aria-readonly="true" />
              </label>
              <label>
                {t("Low-stock level ({unit})", { unit: baseUnit })}
                <input
                  name="minimumQuantityBase"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={selectedItem?.minimumQuantityBase ?? 0}
                  required
                />
              </label>
              <label>
                {t("Purchase cost (IQD)")}
                <input
                  name="purchaseCost"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={selectedItem?.purchaseCost ?? 0}
                  required
                />
              </label>
              <label className="check-row">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={selectedItem?.active ?? true}
                />
                {t("Item is active")}
              </label>
              {dialogError && <p className="error">{dialogError}</p>}
              <div className="modal-actions">
                <button type="button" onClick={closeEditor} disabled={saving}>
                  {t("Cancel")}
                </button>
                <button className="primary" disabled={saving}>
                  <Save size={17} aria-hidden="true" />
                  {t(saving ? "Saving…" : "Save item")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {adjusting && (
        <div className="modal-backdrop">
          <section className="modal" aria-modal="true" role="dialog">
            <header>
              <div>
                <h2>{t("Adjust stock")}</h2>
                <small>
                  {name(adjusting)} ·{" "}
                  {t("Current: {quantity} {unit}", {
                    quantity: adjusting.currentQuantityBase,
                    unit: adjusting.baseUnit,
                  })}
                </small>
              </div>
              <button
                className="icon-button"
                onClick={() => setAdjusting(null)}
                disabled={adjustmentSaving}
                aria-label={t("Close stock adjustment")}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <form className="form-grid" onSubmit={saveAdjustment}>
              <label>
                {t("Adjustment type")}
                <select name="type" defaultValue="MANUAL_IN">
                  <option value="MANUAL_IN">{t("Add stock")}</option>
                  <option value="MANUAL_OUT">{t("Remove stock")}</option>
                  <option value="WASTE">{t("Record waste")}</option>
                  <option value="CORRECTION">{t("Positive correction")}</option>
                </select>
              </label>
              <label>
                {t("Quantity ({unit})", { unit: adjusting.baseUnit })}
                <input
                  name="quantityBase"
                  type="number"
                  min="1"
                  step="1"
                  defaultValue="1"
                  required
                  autoFocus
                />
              </label>
              <label>
                {t("Reason or note")}
                <input
                  name="note"
                  defaultValue={t("Stock adjustment")}
                  minLength={1}
                  maxLength={300}
                  required
                />
              </label>
              {adjustmentError && <p className="error">{adjustmentError}</p>}
              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => setAdjusting(null)}
                  disabled={adjustmentSaving}
                >
                  {t("Cancel")}
                </button>
                <button className="primary" disabled={adjustmentSaving}>
                  <Save size={17} aria-hidden="true" />
                  {t(adjustmentSaving ? "Saving…" : "Save adjustment")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </Page>
  );
}
function Reports({
  token,
  canManageAccounting,
  canUseDrawers,
}: {
  token: string;
  canManageAccounting: boolean;
  canUseDrawers: boolean;
}) {
  const { t } = useI18n();
  const [reportRange, setReportRange] = useState(range());
  const [label, setLabel] = useState("Last 30 days");
  const load = useCallback(
    () => window.cashierOS.report(token, reportRange),
    [token, reportRange],
  );
  const { data, error, refresh } = useData<ReportData>(load, {
    profitability: {
      cost: 0,
      expenses: 0,
      missingCosts: 0,
      grossProfit: 0,
      netProfit: 0,
      margin: null,
      roi: null,
    },
    summary: { orders: 0, sales: 0, service: 0, averageOrder: 0 },
    orders: [],
    products: [],
    categories: [],
    inventory: [],
    purchases: [],
    shifts: [],
    financial: [],
  });
  async function entry(type: "EXPENSE" | "CASH_IN" | "CASH_OUT") {
    try {
      const amount = await appPrompt("Amount (IQD)", "0");
      if (amount === null) return;
      const description = await appPrompt("Description");
      if (!description?.trim()) return;
      const drawer = canUseDrawers
        ? await window.cashierOS.currentShift(token)
        : null;
      await window.cashierOS.createCashEntry(token, {
        type,
        amount: Number(amount),
        description,
        ...(drawer ? { shiftId: drawer.id } : {}),
      });
      await refresh();
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  async function exportFile(format: "PDF" | "XLSX") {
    try {
      await window.cashierOS.exportReport(token, {
        range: reportRange,
        format,
      });
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  function preset(days: number, name: string, offset = 0) {
    const to = new Date();
    to.setHours(24 - offset * 24, 0, 0, 0);
    const from = new Date(to);
    from.setDate(from.getDate() - days);
    setReportRange({ from: from.toISOString(), toExclusive: to.toISOString() });
    setLabel(name);
  }
  async function custom() {
    const from = await appPrompt("From date (YYYY-MM-DD)");
    const to = await appPrompt("To date (YYYY-MM-DD)");
    if (!from || !to) return;
    const end = new Date(`${to}T00:00:00`);
    end.setDate(end.getDate() + 1);
    setReportRange({
      from: new Date(`${from}T00:00:00`).toISOString(),
      toExclusive: end.toISOString(),
    });
    setLabel(`${from} – ${to}`);
  }
  return (
    <Page>
      <Head
        title="Reports & Accounting"
        subtitle={`${t(label)}. ${t("Exports contain structured management data.")}`}
        action={
          <div className="actions">
            <button onClick={() => exportFile("PDF")}>
              <FileText size={16} aria-hidden="true" />
              {t("Export PDF")}
            </button>
            <button className="primary" onClick={() => exportFile("XLSX")}>
              <FileSpreadsheet size={16} aria-hidden="true" />
              {t("Export XLSX")}
            </button>
          </div>
        }
      />
      <div className="report-presets">
        <button onClick={() => preset(1, "Today")}>{t("Today")}</button>
        <button onClick={() => preset(1, "Yesterday", 1)}>
          {t("Yesterday")}
        </button>
        <button onClick={() => preset(7, "Last 7 days")}>{t("7 days")}</button>
        <button onClick={() => preset(30, "Last 30 days")}>
          {t("30 days")}
        </button>
        <button
          onClick={() => {
            setReportRange({
              from: "1970-01-01T00:00:00.000Z",
              toExclusive: range().toExclusive,
            });
            setLabel("All time");
          }}
        >
          {t("All time")}
        </button>
        <button onClick={custom}>{t("Custom")}</button>
      </div>
      <ErrorBanner message={error} />
      <div className="metric-grid">
        <Metric label="Orders" value={data.summary.orders} />
        <Metric label="Sales" value={<Money value={data.summary.sales} />} />
        <Metric
          label="Service"
          value={<Money value={data.summary.service} />}
        />
        <Metric
          label="Average order"
          value={<Money value={data.summary.averageOrder} />}
        />
      </div>
      {data.profitability.missingCosts > 0 && (
        <p className="banner">
          {t(
            "Some sales have no recorded cost. Profit and return are incomplete until costs are recorded.",
          )}
        </p>
      )}
      <div className="metric-grid">
        <Metric
          label="Recorded cost of goods"
          value={<Money value={data.profitability.cost} />}
        />
        <Metric
          label="Gross profit"
          value={
            data.profitability.grossProfit === null ? (
              "—"
            ) : (
              <Money value={data.profitability.grossProfit} />
            )
          }
        />
        <Metric
          label="Expenses"
          value={<Money value={data.profitability.expenses} />}
        />
        <Metric
          label="Net profit"
          value={
            data.profitability.netProfit === null ? (
              "—"
            ) : (
              <Money value={data.profitability.netProfit} />
            )
          }
        />
        <Metric
          label="Gross margin"
          value={
            data.profitability.margin === null
              ? "—"
              : `${data.profitability.margin.toFixed(1)}%`
          }
        />
        <Metric
          label="Return on recorded costs"
          value={
            data.profitability.roi === null
              ? "—"
              : `${data.profitability.roi.toFixed(1)}%`
          }
        />
      </div>
      <p className="muted">
        {t(
          "Net profit = sales + service − cost of goods − recorded expenses. Return = net profit / (cost of goods + expenses). Cash deposits and withdrawals do not change profit.",
        )}
      </p>
      <h2 className="section-title">{t("Product sales")}</h2>
      <DataTable
        heads={[
          "Product",
          "Quantity",
          "Sales",
          "Cost of goods",
          "Gross profit",
          "Margin",
        ]}
        rows={data.products.map((x) => [
          x.name,
          `${x.quantity} ${t(x.saleUnit)}`,
          <Money value={x.sales} />,
          x.missingCosts ? t("Incomplete cost") : <Money value={x.cost} />,
          x.missingCosts ? "—" : <Money value={x.profit} />,
          x.missingCosts || !x.sales
            ? "—"
            : `${((x.profit / x.sales) * 100).toFixed(1)}%`,
        ])}
      />
      <h2 className="section-title">{t("Category sales")}</h2>
      <DataTable
        heads={["Category", "Quantity", "Sales"]}
        rows={data.categories.map((x) => [
          x.name,
          `${x.quantity} ${t(x.saleUnit)}`,
          <Money value={x.sales} />,
        ])}
      />
      <h2 className="section-title">{t("Cash & expense ledger")}</h2>
      {canManageAccounting && (
        <div className="actions">
          <button onClick={() => entry("CASH_IN")}>{t("Cash in")}</button>
          <button onClick={() => entry("CASH_OUT")}>{t("Cash out")}</button>
          <button className="primary" onClick={() => entry("EXPENSE")}>
            {t("Expense")}
          </button>
        </div>
      )}
      <DataTable
        heads={["Time", "Type", "Description", "Amount"]}
        rows={data.financial.map((x) => [
          new Date(x.createdAt).toLocaleString(),
          <Status value={x.type} />,
          x.description,
          <Money value={x.amount} />,
        ])}
      />
    </Page>
  );
}
function Users({ token }: { token: string }) {
  const { t } = useI18n();
  const load = useCallback(() => window.cashierOS.users(token), [token]);
  const { data, error, refresh } = useData<UserRow[]>(load, []);
  const [editing, setEditing] = useState<UserRow | "new" | null>(null);
  const [permissionUser, setPermissionUser] = useState<UserRow | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") || "");
    const pin = String(values.get("pin") || "");
    if (editing === "new" && !password && !pin) {
      setDialogError("Enter a password or a 4–8 digit PIN for the new user.");
      return;
    }
    setSaving(true);
    setDialogError("");
    try {
      await window.cashierOS.saveUser(token, {
        ...(editing === "new" ? {} : { id: editing.id }),
        username: String(values.get("username")),
        displayName: String(values.get("displayName")),
        role: String(values.get("role")) as "ADMIN" | "CASHIER",
        ...(password ? { password } : {}),
        ...(pin ? { pin } : {}),
        active: values.get("active") === "on",
      });
      await refresh();
      setEditing(null);
    } catch (e) {
      setDialogError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  async function savePermissions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!permissionUser) return;
    const values = new FormData(event.currentTarget);
    setSaving(true);
    setDialogError("");
    try {
      await Promise.all(
        userPermissions
          .filter(
            (permission) =>
              (values.get(permission) === "on") !==
              permissionUser.permissions.includes(permission),
          )
          .map((permission) =>
            window.cashierOS.setUserPermission(
              token,
              permissionUser.id,
              permission,
              values.get(permission) === "on",
            ),
          ),
      );
      await refresh();
      setPermissionUser(null);
    } catch (e) {
      setDialogError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  function closeDialog() {
    if (saving) return;
    setEditing(null);
    setPermissionUser(null);
    setDialogError("");
  }
  const selectedUser = editing === "new" ? null : editing;
  return (
    <Page>
      <Head
        title="Users & permissions"
        subtitle="Role permissions are enforced in the main process."
        action={
          <div className="actions">
            <button
              className="primary"
              onClick={() => {
                setDialogError("");
                setEditing("new");
              }}
            >
              <Plus size={17} aria-hidden="true" />
              {t("User")}
            </button>
          </div>
        }
      />
      <ErrorBanner message={error} />
      <DataTable
        heads={["Name", "Username", "Role", "Status", "Permissions", "Action"]}
        rows={data.map((x) => [
          x.displayName,
          x.username,
          <Status value={x.role} />,
          <Status value={x.active ? "ACTIVE" : "DISABLED"} />,
          x.permissions.length,
          <div className="row-actions">
            <button
              className="table-action"
              onClick={() => {
                setDialogError("");
                setEditing(x);
              }}
            >
              <Pencil size={15} aria-hidden="true" />
              {t("Edit")}
            </button>
            <button
              className="table-action"
              onClick={() => {
                setDialogError("");
                setPermissionUser(x);
              }}
            >
              <KeyRound size={15} aria-hidden="true" />
              {t("Permissions")}
            </button>
          </div>,
        ])}
      />
      {editing && (
        <div className="modal-backdrop">
          <section className="modal" aria-modal="true" role="dialog">
            <header>
              <div>
                <h2>{t(selectedUser ? "Edit user" : "Add user")}</h2>
                <small>
                  {t(
                    selectedUser
                      ? "Leave password and PIN blank to keep them unchanged."
                      : "A password or PIN is required.",
                  )}
                </small>
              </div>
              <button
                className="icon-button"
                onClick={closeDialog}
                aria-label={t("Close user editor")}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <form className="form-grid" onSubmit={saveUser}>
              <label>
                {t("Display name")}
                <input
                  name="displayName"
                  defaultValue={selectedUser?.displayName ?? ""}
                  required
                  autoFocus
                />
              </label>
              <label>
                {t("Username")}
                <input
                  name="username"
                  defaultValue={selectedUser?.username ?? ""}
                  minLength={3}
                  maxLength={50}
                  required
                />
              </label>
              <label>
                {t("Role")}
                <select
                  name="role"
                  defaultValue={selectedUser?.role ?? "CASHIER"}
                >
                  <option value="CASHIER">{t("Cashier")}</option>
                  <option value="ADMIN">{t("Administrator")}</option>
                </select>
              </label>
              <label>
                {t(selectedUser ? "New password (optional)" : "Password")}
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder={t("At least 8 characters")}
                />
              </label>
              <label>
                {t(selectedUser ? "New PIN (optional)" : "PIN (optional)")}
                <input
                  name="pin"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  placeholder={t("4–8 digits")}
                />
              </label>
              <label className="check-row">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={selectedUser?.active ?? true}
                />
                {t("User can sign in")}
              </label>
              {dialogError && <p className="error">{dialogError}</p>}
              <div className="modal-actions">
                <button type="button" onClick={closeDialog} disabled={saving}>
                  {t("Cancel")}
                </button>
                <button className="primary" disabled={saving}>
                  <Save size={17} aria-hidden="true" />
                  {t(saving ? "Saving…" : "Save user")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {permissionUser && (
        <div className="modal-backdrop">
          <section className="modal" aria-modal="true" role="dialog">
            <header>
              <div>
                <h2>{t("User permissions")}</h2>
                <small>{permissionUser.displayName}</small>
              </div>
              <button
                className="icon-button"
                onClick={closeDialog}
                aria-label={t("Close permissions editor")}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <form className="form-grid" onSubmit={savePermissions}>
              <div className="permission-grid">
                {userPermissions.map((permission) => (
                  <label className="check-row" key={permission}>
                    <input
                      type="checkbox"
                      name={permission}
                      defaultChecked={permissionUser.permissions.includes(
                        permission,
                      )}
                    />
                    <span>{permissionLabel(permission)}</span>
                  </label>
                ))}
              </div>
              {dialogError && <p className="error">{dialogError}</p>}
              <div className="modal-actions">
                <button type="button" onClick={closeDialog} disabled={saving}>
                  {t("Cancel")}
                </button>
                <button className="primary" disabled={saving}>
                  <Save size={17} aria-hidden="true" />
                  {t(saving ? "Saving…" : "Save permissions")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </Page>
  );
}

const userPermissions = [
  "pos.use",
  "orders.read",
  "orders.reprint",
  "orders.void",
  "shifts.use",
  "menu.manage",
  "inventory.manage",
  "accounting.manage",
  "reports.read",
  "users.manage",
  "printers.manage",
  "logs.read",
  "audit.read",
  "backup.manage",
  "settings.manage",
];

function permissionLabel(permission: string) {
  const [module, action] = permission.split(".");
  return `${module![0]!.toUpperCase()}${module!.slice(1)} — ${action!.replaceAll("_", " ")}`;
}

function Printers({ token }: { token: string }) {
  const { t } = useI18n();
  const printers = useData<PrinterRow[]>(
    useCallback(() => window.cashierOS.printers(token), [token]),
    [],
  );
  const jobs = useData<PrintJobRow[]>(
    useCallback(() => window.cashierOS.printJobs(token), [token]),
    [],
  );
  const [editing, setEditing] = useState<PrinterRow | "new" | null>(null);
  const [connectionType, setConnectionType] = useState<"WINDOWS" | "TCP">(
    "WINDOWS",
  );
  const [saving, setSaving] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const selectedPrinter = editing === "new" ? null : editing;
  function openEditor(printer: PrinterRow | "new") {
    setEditing(printer);
    setConnectionType(
      printer === "new"
        ? "WINDOWS"
        : (printer.connectionType as "WINDOWS" | "TCP"),
    );
    setDialogError("");
  }
  function closeEditor() {
    if (saving) return;
    setEditing(null);
    setDialogError("");
  }
  function printerConfig(printer: PrinterRow | null) {
    try {
      return printer
        ? (JSON.parse(printer.connectionJson) as {
            host?: string;
            port?: number;
            systemName?: string;
          })
        : {};
    } catch {
      return {};
    }
  }
  async function savePrinter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSaving(true);
    setDialogError("");
    try {
      await window.cashierOS.savePrinter(token, {
        ...(selectedPrinter ? { id: selectedPrinter.id } : {}),
        name: String(data.get("name")),
        printerType: data.get("printerType") as "CASHIER" | "KITCHEN" | "CAFE",
        connectionType,
        connectionJson:
          connectionType === "TCP"
            ? JSON.stringify({
                host: String(data.get("host")),
                port: Number(data.get("port")),
              })
            : JSON.stringify({
                systemName: String(data.get("systemName")),
              }),
        active: data.get("active") === "on",
      });
      setEditing(null);
      await printers.refresh();
    } catch (e) {
      setDialogError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  async function deletePrinter(printer: PrinterRow) {
    if (
      !(await appConfirm(
        t('Delete printer "{name}"? Existing print-job history will be kept.', {
          name: printer.name,
        }),
      ))
    )
      return;
    try {
      await window.cashierOS.deletePrinter(token, printer.id);
      await Promise.all([printers.refresh(), jobs.refresh()]);
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  async function retry(id: string) {
    try {
      await window.cashierOS.retryPrintJob(token, id);
      await jobs.refresh();
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  async function testPrinter(id: string) {
    try {
      await window.cashierOS.testPrinter(token, id);
      await appAlert(t("Test print sent successfully."));
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  return (
    <Page>
      <Head
        title="Printers & queue"
        subtitle="Customer, kitchen, and café jobs remain durable through failures."
        action={
          <div className="actions">
            <button className="primary" onClick={() => openEditor("new")}>
              <Plus size={17} aria-hidden="true" />
              {t("Add printer")}
            </button>
          </div>
        }
      />
      <ErrorBanner message={printers.error || jobs.error} />
      <div className="printer-grid">
        {printers.data.map((x) => (
          <article className="metric" key={x.id}>
            <small>{t(x.printerType)}</small>
            <strong>{x.name}</strong>
            <span>
              {t(x.connectionType)} · {x.pending} {t("queued")} · {x.failed}{" "}
              {t("failed")}
            </span>
            <span>
              {t("Last success")}:{" "}
              {x.lastSuccessfulPrintAt
                ? new Date(x.lastSuccessfulPrintAt).toLocaleString()
                : t("Never")}
            </span>
            <div className="row-actions">
              <button
                className="table-action"
                onClick={() => void testPrinter(x.id)}
              >
                <Printer size={15} aria-hidden="true" />
                {t("Test print")}
              </button>
              <button className="table-action" onClick={() => openEditor(x)}>
                <Pencil size={15} aria-hidden="true" />
                {t("Edit")}
              </button>
              <button
                className="table-action danger"
                onClick={() => void deletePrinter(x)}
              >
                <Trash2 size={15} aria-hidden="true" />
                {t("Delete")}
              </button>
            </div>
          </article>
        ))}
      </div>
      <h2 className="section-title">{t("Print queue")}</h2>
      <DataTable
        heads={[
          "Order",
          "Destination",
          "Job",
          "Status",
          "Attempts",
          "Created",
          "Action",
        ]}
        rows={jobs.data.map((x) => [
          <>#{x.orderNumber}</>,
          x.printerType,
          x.jobType,
          <Status value={x.status} />,
          x.attemptCount,
          new Date(x.createdAt).toLocaleString(),
          x.status === "FAILED" ? (
            <button className="table-action" onClick={() => retry(x.id)}>
              <RefreshCw size={15} aria-hidden="true" />
              {t("Retry")}
            </button>
          ) : (
            "—"
          ),
        ])}
      />
      {editing && (
        <div className="modal-backdrop">
          <section className="modal" aria-modal="true" role="dialog">
            <header>
              <div>
                <h2>{t(selectedPrinter ? "Edit printer" : "Add printer")}</h2>
                <small>
                  {t("Configure the destination and printer connection.")}
                </small>
              </div>
              <button
                className="icon-button"
                onClick={closeEditor}
                aria-label={t("Close printer form")}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <form className="form-grid" onSubmit={savePrinter}>
              <label>
                {t("Printer name")}
                <input
                  name="name"
                  defaultValue={selectedPrinter?.name ?? ""}
                  maxLength={100}
                  required
                  autoFocus
                />
              </label>
              <label>
                {t("Destination")}
                <select
                  name="printerType"
                  defaultValue={selectedPrinter?.printerType ?? "CASHIER"}
                >
                  <option value="CASHIER">{t("Cashier")}</option>
                  <option value="KITCHEN">{t("Kitchen")}</option>
                  <option value="CAFE">{t("Cafe")}</option>
                </select>
              </label>
              <label>
                {t("Connection type")}
                <select
                  value={connectionType}
                  onChange={(event) =>
                    setConnectionType(event.target.value as "WINDOWS" | "TCP")
                  }
                >
                  <option value="WINDOWS">{t("Windows printer")}</option>
                  <option value="TCP">{t("Network printer (TCP)")}</option>
                </select>
              </label>
              {connectionType === "TCP" ? (
                <>
                  <label>
                    {t("IP address")}
                    <input
                      name="host"
                      defaultValue={printerConfig(selectedPrinter).host ?? ""}
                      required
                    />
                  </label>
                  <label>
                    {t("Port")}
                    <input
                      name="port"
                      type="number"
                      min="1"
                      max="65535"
                      defaultValue={printerConfig(selectedPrinter).port ?? 9100}
                      required
                    />
                  </label>
                </>
              ) : (
                <label>
                  {t("Windows printer name")}
                  <input
                    name="systemName"
                    defaultValue={
                      printerConfig(selectedPrinter).systemName ?? ""
                    }
                    required
                  />
                </label>
              )}
              <label className="check-row">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={selectedPrinter?.active ?? true}
                />
                {t("Printer is active")}
              </label>
              {dialogError && <p className="error">{dialogError}</p>}
              <div className="modal-actions">
                <button type="button" onClick={closeEditor} disabled={saving}>
                  {t("Cancel")}
                </button>
                <button className="primary" disabled={saving}>
                  <Save size={17} aria-hidden="true" />
                  {t(saving ? "Saving…" : "Save printer")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </Page>
  );
}
function Logs({ token, type }: { token: string; type: "audit" | "system" }) {
  const { t } = useI18n();
  const load = useCallback(
    () => window.cashierOS.logs(token, type),
    [token, type],
  );
  const { data, error } = useData<LogRow[]>(load, []);
  const [query, setQuery] = useState("");
  const visible = data.filter((x) =>
    `${x.timestamp} ${x.user ?? ""} ${x.event} ${x.module ?? ""} ${x.entityType ?? ""} ${x.entityId ?? ""} ${x.metadata}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <Page>
      <Head
        title={type === "audit" ? "Audit logs" : "System logs"}
        subtitle={
          type === "audit"
            ? "Business-critical changes and actors."
            : "Meaningful application interactions and operational events."
        }
      />
      <ErrorBanner message={error} />
      <label className="log-search">
        {t("Filter by user, date, module, action, event, order or entity")}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Type to filter logs…")}
        />
      </label>
      <DataTable
        heads={[
          "Time",
          "User",
          "Event",
          "Module / Entity",
          "Entity ID",
          "Metadata",
        ]}
        rows={visible.map((x) => [
          new Date(x.timestamp).toLocaleString(),
          x.user || t("System"),
          x.event,
          x.module || x.entityType || "—",
          x.entityId || "—",
          <code className="metadata">{x.metadata}</code>,
        ])}
      />
    </Page>
  );
}
function Backups({ token, isAdmin }: { token: string; isAdmin: boolean }) {
  const { t } = useI18n();
  const load = useCallback(() => window.cashierOS.backups(token), [token]);
  const { data, error, refresh } = useData<BackupRow[]>(load, []);
  const [busy, setBusy] = useState(false);
  const [showResetOptions, setShowResetOptions] = useState(false);
  async function create() {
    setBusy(true);
    try {
      await window.cashierOS.createBackup(token);
      await refresh();
    } catch (e) {
      await appAlert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function restore() {
    if (
      !(await appConfirm(
        "Restore a backup? cashierOS will first create an emergency backup, verify the selected archive, and restart.",
      ))
    )
      return;
    const adminSecret = await appPrompt(
      "Enter your Admin password or PIN to authorize restore",
    );
    if (!adminSecret) return;
    setBusy(true);
    try {
      await window.cashierOS.restoreBackup(token, adminSecret);
    } catch (e) {
      await appAlert(errorMessage(e));
      setBusy(false);
    }
  }
  async function usb() {
    setBusy(true);
    try {
      await window.cashierOS.createUsbBackup(token);
      await refresh();
    } catch (e) {
      await appAlert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function resetData() {
    const phrase = await appPrompt(
      "This permanently clears orders, shifts, accounting, purchases, print jobs, logs, and stock quantities. A verified emergency backup will be created first. Type RESET to continue.",
    );
    if (phrase !== "RESET") {
      if (phrase !== null)
        await appAlert("Reset cancelled. Type RESET exactly.");
      return;
    }
    const adminSecret = await appPrompt(
      "Enter your Admin password or PIN to authorize the clean slate",
    );
    if (!adminSecret) return;
    setBusy(true);
    try {
      const backup = await window.cashierOS.resetTransactionalData(
        token,
        adminSecret,
      );
      await refresh();
      await appAlert(
        t("Test data was cleared. Emergency backup saved at: {path}", {
          path: backup.path,
        }),
      );
    } catch (e) {
      await appAlert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page>
      <Head
        title="Backup & restore"
        subtitle="Verified database and media snapshots stored locally."
        action={
          <div className="actions">
            <button onClick={restore} disabled={busy}>
              <RotateCcw size={16} aria-hidden="true" />
              {t("Restore backup")}
            </button>
            <button onClick={usb} disabled={busy}>
              <Usb size={16} aria-hidden="true" />
              {t("Backup to USB")}
            </button>
            <button className="primary" onClick={create} disabled={busy}>
              <DatabaseBackup size={16} aria-hidden="true" />
              {t(busy ? "Verifying…" : "Create backup")}
            </button>
          </div>
        }
      />
      <ErrorBanner message={error} />
      {isAdmin && (
        <section className="reset-options">
          <button
            className="reset-options-toggle"
            onClick={() => setShowResetOptions((visible) => !visible)}
            aria-expanded={showResetOptions}
          >
            <Trash2 size={15} aria-hidden="true" />
            {t(
              showResetOptions
                ? "Hide data reset options"
                : "Show data reset options",
            )}
          </button>
          {showResetOptions && (
            <div className="danger-zone">
              <div>
                <p className="eyebrow">{t("DANGER ZONE")}</p>
                <h2>{t("Start with a clean slate")}</h2>
                <p>
                  {t(
                    "Clear test-period orders and transactional data while keeping users, menu, printers, settings, and backup files.",
                  )}
                </p>
              </div>
              <button
                className="danger-button"
                onClick={() => void resetData()}
                disabled={busy}
              >
                <Trash2 size={16} aria-hidden="true" />
                {t("Clear test data")}
              </button>
            </div>
          )}
        </section>
      )}
      <DataTable
        heads={["Created", "Type", "Status", "Size", "Verified", "Path"]}
        rows={data.map((x) => [
          new Date(x.createdAt).toLocaleString(),
          x.backupType,
          <Status value={x.status} />,
          x.sizeBytes ? `${(x.sizeBytes / 1024 / 1024).toFixed(2)} MB` : "—",
          x.verifiedAt ? new Date(x.verifiedAt).toLocaleString() : "—",
          x.path,
        ])}
      />
    </Page>
  );
}
function Settings({ token }: { token: string }) {
  const load = useCallback(() => window.cashierOS.getSettings(token), [token]);
  const { data, error, refresh } = useData<Record<string, unknown>>(load, {});
  async function save(key: string, value: unknown) {
    try {
      await window.cashierOS.updateSetting(token, key, value);
      await refresh();
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  const service = data["service"] as
    { enabled: boolean; basisPoints: number } | undefined;
  return (
    <Page>
      <Head
        title="Restaurant settings"
        subtitle="Changes are versioned and audited; paid orders keep their historical values."
      />
      <ErrorBanner message={error} />
      <div className="settings-grid">
        <Setting
          label="Restaurant name"
          value={String(data["restaurant.name"] ?? "")}
          onSave={(v) => save("restaurant.name", v)}
        />
        <Setting
          label="Receipt footer"
          value={String(data["receipt.footer"] ?? "")}
          onSave={(v) => save("receipt.footer", v)}
        />
        <Setting
          label="Currency"
          value={String(data["currency"] ?? "IQD")}
          onSave={(v) => save("currency", v)}
        />
        <Setting
          label="Service charge %"
          value={String((service?.basisPoints ?? 0) / 100)}
          onSave={(v) =>
            save("service", {
              enabled: Number(v) > 0,
              basisPoints: Math.round(Number(v) * 100),
            })
          }
        />
        <Setting
          label="Allow negative stock"
          value={String(Boolean(data["inventory.allowNegative"]))}
          onSave={(v) =>
            save("inventory.allowNegative", v.toLowerCase() === "true")
          }
        />
      </div>
    </Page>
  );
}
function Shifts({ token }: { token: string }) {
  const { t } = useI18n();
  const load = useCallback(() => window.cashierOS.shifts(token), [token]);
  const { data, error, refresh } = useData<ShiftRow[]>(load, []);
  const [closing, setClosing] = useState<ShiftRow | null>(null);
  const [costs, setCosts] = useState<
    Array<{
      productId: string;
      name: string;
      saleUnit: "piece" | "kg";
      quantity: number;
      sellingPrice: number;
      purchaseCost: number | null;
      draft: string;
    }>
  >([]);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  async function close(x: ShiftRow) {
    setBusy(true);
    try {
      const rows = await window.cashierOS.shiftCosts(token, x.id);
      setCosts(
        rows.map((row) => ({
          ...row,
          draft: row.purchaseCost === null ? "" : String(row.purchaseCost),
        })),
      );
      setDialogError("");
      setClosing(x);
    } catch (e) {
      await appAlert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function finish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!closing || busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setDialogError("");
    try {
      await window.cashierOS.closeShift(token, {
        shiftId: closing.id,
        actualCash: Number(form.get("actualCash")),
        costs: costs
          .filter((x) => x.draft !== "")
          .map((x) => ({
            productId: x.productId,
            purchaseCost: Number(x.draft),
          })),
      });
      setClosing(null);
      await refresh();
    } catch (e) {
      setDialogError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page>
      <Head
        title="Cash Drawer"
        subtitle="Opening, expected, actual, and cash differences."
      />
      <ErrorBanner message={error} />
      <DataTable
        heads={[
          "Cashier",
          "Opened",
          "Status",
          "Opening",
          "Expected",
          "Actual",
          "Difference",
          "Action",
        ]}
        rows={data.map((x) => [
          x.cashier,
          new Date(x.openedAt).toLocaleString(),
          <Status value={x.status} />,
          <Money value={x.openingCash} />,
          x.expectedCash === null ? "—" : <Money value={x.expectedCash} />,
          x.actualCash === null ? "—" : <Money value={x.actualCash} />,
          x.difference === null ? "—" : <Money value={x.difference} />,
          x.status === "OPEN" ? (
            <button
              className="table-action"
              disabled={busy}
              onClick={() => close(x)}
            >
              <LockKeyhole size={15} aria-hidden="true" />
              {t("Close cash drawer")}
            </button>
          ) : (
            "—"
          ),
        ])}
      />
      {closing && (
        <div className="modal-backdrop">
          <section
            className="modal drawer-close-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-close-title"
          >
            <h2 id="drawer-close-title">
              {t("Review costs & close cash drawer")}
            </h2>
            <p>
              {closing.cashier} · {new Date(closing.openedAt).toLocaleString()}
            </p>
            <p className="muted">
              {t(
                "Review the purchase cost per kg or piece for this drawer. These costs apply to its sales and become the default for future sales. Closed drawers stay unchanged.",
              )}
            </p>
            <form className="form-grid" onSubmit={finish}>
              <div className="data-table">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Product",
                        "Quantity",
                        "Average selling price",
                        "Purchase cost per unit (IQD)",
                      ].map((h) => (
                        <th key={h}>{t(h)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {costs.map((x, index) => (
                      <tr key={x.productId}>
                        <td>{x.name}</td>
                        <td>
                          {x.quantity} {t(x.saleUnit)}
                        </td>
                        <td>
                          <Money value={x.sellingPrice} /> / {t(x.saleUnit)}
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            aria-label={`${t("Purchase cost")} ${x.name}`}
                            value={x.draft}
                            placeholder={t("Not recorded")}
                            disabled={busy}
                            onChange={(e) =>
                              setCosts((rows) =>
                                rows.map((row, i) =>
                                  i === index
                                    ? { ...row, draft: e.target.value }
                                    : row,
                                ),
                              )
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!costs.length && (
                <p>{t("No paid sales in this cash drawer.")}</p>
              )}
              {costs.some((x) => x.draft === "") && (
                <p className="banner">
                  {t(
                    "Leave blank to keep existing sale costs. Sales without costs will be marked incomplete in reports.",
                  )}
                </p>
              )}
              <label>
                {t("Actual cash counted (IQD)")}
                <input
                  name="actualCash"
                  type="number"
                  min="0"
                  step="1"
                  required
                  autoFocus
                  disabled={busy}
                />
              </label>
              <ErrorBanner message={dialogError} />
              <div className="modal-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setClosing(null)}
                >
                  {t("Cancel")}
                </button>
                <button className="primary" disabled={busy}>
                  {t(busy ? "Saving…" : "Confirm costs & close drawer")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </Page>
  );
}
function Page({ children }: { children: React.ReactNode }) {
  return <section className="admin-page full">{children}</section>;
}
function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  tone?: string;
}) {
  const { t } = useI18n();
  return (
    <article className={`metric ${tone || ""}`}>
      <small>{t(label)}</small>
      <strong>{value}</strong>
    </article>
  );
}
function Status({ value }: { value: string }) {
  const { t } = useI18n();
  return (
    <span className={`status ${value.toLowerCase()}`}>
      {t(value.replaceAll("_", " "))}
    </span>
  );
}
function DataTable({
  heads,
  rows,
}: {
  heads: string[];
  rows: React.ReactNode[][];
}) {
  const { t } = useI18n();
  return (
    <div className="data-table">
      <table>
        <thead>
          <tr>
            {heads.map((x) => (
              <th key={x}>{t(x)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <div className="empty">
          <b>{t("No records yet")}</b>
          <span>{t("New activity will appear here.")}</span>
        </div>
      )}
    </div>
  );
}
function Setting({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (value: string) => void;
}) {
  const { t } = useI18n();
  const [current, setCurrent] = useState(value);
  useEffect(() => setCurrent(value), [value]);
  return (
    <label className="setting">
      <span>{t(label)}</span>
      <input value={current} onChange={(e) => setCurrent(e.target.value)} />
      <button onClick={() => onSave(current)}>
        <Save size={15} aria-hidden="true" />
        {t("Save")}
      </button>
    </label>
  );
}
