import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ChevronRight,
  Minus,
  Plus,
  Printer,
  WalletCards,
  X,
} from "lucide-react";
import type {
  CartLine,
  CompletedSale,
  MenuSnapshot,
  SaleQuote,
} from "../../shared/domain";
import { assertQuantity, lineAmount } from "../../shared/calculations";
import { formatReceiptDate } from "../../shared/format";
import { errorMessage, formatIQD } from "./lib";
import { useI18n } from "./i18n";

type ReceiptPreview = {
  sale: CompletedSale;
  lines: Array<{
    name: string;
    nameKu: string | null;
    quantity: number;
    saleUnit: "piece" | "kg";
    unitPrice: number;
  }>;
};

export function PosScreen({
  token,
  restaurant,
}: {
  token: string;
  restaurant: string;
}) {
  const { t, name, language } = useI18n();
  const [menu, setMenu] = useState<MenuSnapshot>({
    categories: [],
    products: [],
  });
  const [category, setCategory] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [quote, setQuote] = useState<SaleQuote | null>(null);
  const [shift, setShift] = useState<{
    id: string;
    openingCash: number;
    openedAt: string;
  } | null>(null);
  const [weightProduct, setWeightProduct] = useState<string | null>(null);
  const [weightDraft, setWeightDraft] = useState("");
  const [weightError, setWeightError] = useState("");
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [lastOrder, setLastOrder] = useState<number | null>(null);
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());
  const [search, setSearch] = useState("");
  const [shiftDialog, setShiftDialog] = useState(false);
  const [openingShift, setOpeningShift] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptPreview | null>(null);
  async function refresh() {
    const [m, s] = await Promise.all([
      window.cashierOS.menu(token),
      window.cashierOS.currentShift(token),
    ]);
    setMenu(m);
    setShift(s);
    setCategory((x) => x || m.categories[0]?.id || "");
  }
  useEffect(() => {
    void refresh().catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(() => {
    if (!cart.length) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    setQuote(null);
    void window.cashierOS
      .quote(token, cart)
      .then((value) => {
        if (!cancelled) {
          setQuote(value);
          setError("");
        }
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [cart]);
  const products = useMemo(
    () =>
      menu.products.filter(
        (p) =>
          p.categoryId === category &&
          (!search ||
            `${p.name} ${p.nameKu ?? ""}`
              .toLowerCase()
              .includes(search.toLowerCase())),
      ),
    [menu, category, search],
  );
  function editWeight(id: string) {
    setWeightProduct(id);
    setWeightDraft(
      String(cart.find((x) => x.productId === id)?.quantity ?? ""),
    );
    setWeightError("");
  }
  function saveWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!weightProduct) return;
    try {
      const amount = Number(weightDraft);
      assertQuantity(amount, "kg");
      setQuote(null);
      setCart((lines) =>
        lines.some((x) => x.productId === weightProduct)
          ? lines.map((x) =>
              x.productId === weightProduct ? { ...x, quantity: amount } : x,
            )
          : [...lines, { productId: weightProduct, quantity: amount }],
      );
      setWeightProduct(null);
    } catch (e) {
      setWeightError(errorMessage(e));
    }
  }
  function add(id: string) {
    if (paying) return;
    if (menu.products.find((x) => x.id === id)?.saleUnit === "kg") {
      editWeight(id);
      return;
    }
    setQuote(null);
    setCart((lines) => {
      const found = lines.find((x) => x.productId === id);
      return found
        ? lines.map((x) =>
            x.productId === id
              ? { ...x, quantity: Math.min(999, x.quantity + 1) }
              : x,
          )
        : [...lines, { productId: id, quantity: 1 }];
    });
    void window.cashierOS.logInteraction(token, {
      eventType: "PRODUCT_BUTTON_CLICKED",
      module: "POS",
      action: "add_product",
      screen: "pos",
      buttonId: id,
    });
  }
  function quantity(id: string, delta: number) {
    if (paying) return;
    setQuote(null);
    setCart((lines) =>
      lines
        .map((x) =>
          x.productId === id
            ? {
                ...x,
                quantity: Math.min(
                  999,
                  Math.round((x.quantity + delta) * 1000) / 1000,
                ),
              }
            : x,
        )
        .filter((x) => x.quantity > 0),
    );
  }
  async function openShift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const openingCash = Number(values.get("openingCash"));
    if (!Number.isFinite(openingCash) || openingCash < 0) {
      setError(t("Opening cash must be zero or a positive IQD amount."));
      return;
    }
    setOpeningShift(true);
    setError("");
    try {
      setShift(await window.cashierOS.openShift(token, openingCash));
      setShiftDialog(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setOpeningShift(false);
    }
  }
  async function complete() {
    if (!shift || !quote) return;
    setPaying(true);
    setError("");
    try {
      const sale = await window.cashierOS.completeSale(token, {
        operationId,
        shiftId: shift.id,
        items: cart,
        cashReceived: quote.total,
      });
      setReceipt({
        sale,
        lines: cart.map((line) => {
          const product = menu.products.find((x) => x.id === line.productId)!;
          return {
            name: product.name,
            nameKu: product.nameKu,
            quantity: line.quantity,
            saleUnit: product.saleUnit ?? "piece",
            unitPrice: product.price,
          };
        }),
      });
      setLastOrder(sale.orderNumber);
      setCart([]);
      setOperationId(crypto.randomUUID());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPaying(false);
    }
  }
  return (
    <div className="pos">
      <aside className="categories">
        <p className="eyebrow">{t("MENU")}</p>
        {menu.categories.map((c) => (
          <button
            key={c.id}
            className={category === c.id ? "active" : ""}
            onClick={() => setCategory(c.id)}
          >
            {name(c)}
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        ))}
      </aside>
      <main className="products">
        <header>
          <div>
            <p className="eyebrow">{t("ORDER STATION")}</p>
            <h1>
              {menu.categories.find((c) => c.id === category)
                ? name(menu.categories.find((c) => c.id === category)!)
                : t("Menu")}
            </h1>
          </div>
          <div className="pos-tools">
            <input
              className="product-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search products…")}
            />
            <div className={`shift ${shift ? "open" : ""}`}>
              <i />
              {t(shift ? "Drawer open" : "Open drawer required")}
            </div>
          </div>
        </header>
        {error && <p className="error banner">{error}</p>}
        {lastOrder && (
          <p className="success banner">
            {t("Order #{number} completed and sent to the print queue.", {
              number: lastOrder,
            })}
          </p>
        )}
        <div className="product-grid">
          {products.map((p) => (
            <button
              className="product-card"
              disabled={!p.available || paying}
              key={p.id}
              onClick={() => add(p.id)}
            >
              <div className="product-image">
                {p.imagePath ? (
                  <img src={`cashier-media://products/${p.id}`} alt="" />
                ) : (
                  p.name.slice(0, 1)
                )}
              </div>
              <div>
                <b>{name(p)}</b>
                {p.nameKu && language === "en" && (
                  <small className="sorani-name" lang="ckb" dir="rtl">
                    {p.nameKu}
                  </small>
                )}
                <span>
                  {formatIQD(p.price)} / {t(p.saleUnit ?? "piece")}
                </span>
              </div>
              {!p.available && <em>{t("OUT OF STOCK")}</em>}
            </button>
          ))}
          {!products.length && (
            <div className="empty product-empty">
              <b>{t("No products in this category")}</b>
              <span>{t("An administrator can add items in Menu.")}</span>
            </div>
          )}
        </div>
      </main>
      <aside className="order">
        <header>
          <div>
            <p className="eyebrow">{t("CURRENT ORDER")}</p>
            <h2>
              {cart.length} {t("items")}
            </h2>
          </div>
          <button
            className="clear"
            onClick={() => {
              setCart([]);
              setOperationId(crypto.randomUUID());
            }}
            disabled={!cart.length || paying}
          >
            {t("Clear")}
          </button>
        </header>
        <div className="order-lines">
          {cart.map((line) => {
            const p = menu.products.find((x) => x.id === line.productId)!;
            return (
              <div className="order-line" key={line.productId}>
                <div>
                  <b>{name(p)}</b>
                  <span>{formatIQD(lineAmount(p.price, line.quantity))}</span>
                </div>
                <div className="stepper">
                  <button
                    onClick={() => quantity(p.id, -1)}
                    aria-label={t("Decrease {name} quantity", {
                      name: name(p),
                    })}
                  >
                    <Minus size={16} aria-hidden="true" />
                  </button>
                  {p.saleUnit === "kg" ? (
                    <button
                      className="weight-quantity"
                      disabled={paying}
                      onClick={() => editWeight(p.id)}
                      aria-label={`${t("Edit weight")} ${name(p)}`}
                    >
                      {line.quantity} {t("kg")}
                    </button>
                  ) : (
                    <strong>{line.quantity}</strong>
                  )}
                  <button
                    onClick={() => quantity(p.id, 1)}
                    aria-label={t("Increase {name} quantity", {
                      name: name(p),
                    })}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
          {!cart.length && (
            <div className="empty">
              <b>{t("Your order is empty")}</b>
              <span>{t("Tap a product to add it.")}</span>
            </div>
          )}
        </div>
        <footer>
          <div className="totals">
            <span>
              {t("Subtotal")} <b>{formatIQD(quote?.subtotal ?? 0)}</b>
            </span>
            <span>
              {t("Service")}{" "}
              {quote?.servicePercentageBasisPoints
                ? `${quote.servicePercentageBasisPoints / 100}%`
                : ""}
              <b>{formatIQD(quote?.serviceAmount ?? 0)}</b>
            </span>
            <span className="total">
              {t("Total")} <b>{formatIQD(quote?.total ?? 0)}</b>
            </span>
          </div>
          {!shift ? (
            <button
              className="primary checkout"
              onClick={() => {
                setError("");
                setShiftDialog(true);
              }}
            >
              {t("Open cash drawer")}
              <WalletCards size={18} aria-hidden="true" />
            </button>
          ) : (
            <button
              className="primary checkout"
              disabled={!quote || paying}
              onClick={complete}
            >
              {t(paying ? "Selling…" : "Sell")}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          )}
        </footer>
      </aside>
      {weightProduct && (
        <div className="modal-backdrop">
          <section
            className="modal shift-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="weight-title"
          >
            <h2 id="weight-title">{t("Edit weight")}</h2>
            <p>{name(menu.products.find((x) => x.id === weightProduct)!)}</p>
            <form className="form-grid" onSubmit={saveWeight}>
              <label>
                {t("Weight (kg)")}
                <input
                  type="number"
                  min="0.001"
                  max="999"
                  step="0.001"
                  value={weightDraft}
                  onChange={(e) => setWeightDraft(e.target.value)}
                  required
                  autoFocus
                  placeholder="1.250"
                />
              </label>
              {weightError && <p className="error">{weightError}</p>}
              <div className="modal-actions">
                <button type="button" onClick={() => setWeightProduct(null)}>
                  {t("Cancel")}
                </button>
                <button className="primary">{t("Save quantity")}</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {shiftDialog && (
        <div className="modal-backdrop">
          <section
            className="modal shift-modal"
            aria-modal="true"
            role="dialog"
          >
            <header>
              <div>
                <p className="eyebrow">{t("CASH DRAWER")}</p>
                <h2>{t("Open cash drawer")}</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setShiftDialog(false)}
                disabled={openingShift}
                aria-label={t("Close drawer form")}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <p className="muted">
              {t(
                "Enter the cash currently inside the drawer. Use zero if the drawer is empty.",
              )}
            </p>
            <form className="form-grid" onSubmit={openShift}>
              <label>
                {t("Opening cash (IQD)")}
                <input
                  name="openingCash"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue="0"
                  required
                  autoFocus
                />
              </label>
              {error && <p className="error">{error}</p>}
              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => setShiftDialog(false)}
                  disabled={openingShift}
                >
                  {t("Cancel")}
                </button>
                <button className="primary" disabled={openingShift}>
                  <WalletCards size={17} aria-hidden="true" />
                  {t(openingShift ? "Opening…" : "Open cash drawer")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {receipt && (
        <div className="modal-backdrop receipt-backdrop">
          <section className="receipt-dialog" aria-modal="true" role="dialog">
            <div className="receipt-sheet">
              <header className="receipt-heading">
                <div className="receipt-topline">
                  <b className="receipt-order-number">
                    <small>{t("Order")}</small> #{receipt.sale.orderNumber}
                  </b>
                  <h2>{restaurant}</h2>
                </div>
                <p>{t("Cash receipt")}</p>
              </header>
              <div className="receipt-meta">
                <span>{t("Date")}</span>
                <b>{formatReceiptDate(receipt.sale.createdAt)}</b>
              </div>
              <div className="receipt-lines">
                {receipt.lines.map((line, index) => (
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
                  {t("Subtotal")} <b>{formatIQD(receipt.sale.subtotal)}</b>
                </span>
                {receipt.sale.serviceAmount > 0 && (
                  <span>
                    {t("Service")}{" "}
                    <b>{formatIQD(receipt.sale.serviceAmount)}</b>
                  </span>
                )}
                <span className="grand-total">
                  {t("Total")} <b>{formatIQD(receipt.sale.total)}</b>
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
    </div>
  );
}
