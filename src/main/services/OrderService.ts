import { randomUUID } from "node:crypto";
import type { Database } from "better-sqlite3";
import {
  assertQuantity,
  lineAmount,
  calculateChange,
  quoteFromPrices,
} from "../../shared/calculations";
import type {
  CartLine,
  CompleteSaleInput,
  CompletedSale,
  Product,
  SaleQuote,
  SessionUser,
} from "../../shared/domain";
import type { MenuRepository } from "../repositories/contracts";

export class OrderService {
  constructor(
    private readonly db: Database,
    private readonly menu: MenuRepository,
    private readonly identity: { deviceId: string; branchId: string },
  ) {}
  quote(items: CartLine[]): SaleQuote {
    const products = this.loadSaleProducts(items);
    return this.buildQuote(items, products);
  }
  complete(input: CompleteSaleInput, user: SessionUser): CompletedSale {
    const existing = this.db
      .prepare(
        "SELECT id,order_number orderNumber,subtotal,service_percentage_basis_points servicePercentageBasisPoints,service_amount serviceAmount,total,cash_received cashReceived,change_given changeGiven,created_at createdAt FROM orders WHERE device_id=? AND operation_id=?",
      )
      .get(this.identity.deviceId, input.operationId) as
      CompletedSale | undefined;
    if (existing) return existing;
    const products = this.loadSaleProducts(input.items);
    const quote = this.buildQuote(input.items, products);
    const change = calculateChange(quote.total, input.cashReceived);
    const now = new Date().toISOString();
    const orderId = randomUUID();
    const create = this.db.transaction(() => {
      const shift = this.db
        .prepare(
          "SELECT id FROM cashier_shifts WHERE id=? AND cashier_id=? AND status='OPEN'",
        )
        .get(input.shiftId, user.id);
      if (!shift) throw new Error("An open cashier shift is required");
      const orderNumber = (
        this.db
          .prepare(
            "SELECT coalesce(max(order_number),0)+1 value FROM orders WHERE branch_id=?",
          )
          .get(this.identity.branchId) as { value: number }
      ).value;
      this.db
        .prepare(
          `INSERT INTO orders(id,operation_id,order_number,cashier_id,shift_id,subtotal,service_percentage_basis_points,service_amount,total,cash_received,change_given,status,created_at,updated_at,created_by,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .run(
          orderId,
          input.operationId,
          orderNumber,
          user.id,
          input.shiftId,
          quote.subtotal,
          quote.servicePercentageBasisPoints,
          quote.serviceAmount,
          quote.total,
          input.cashReceived,
          change,
          "PAID",
          now,
          now,
          user.id,
          this.identity.deviceId,
          this.identity.branchId,
        );
      const insertItem = this.db.prepare(
        `INSERT INTO order_items(id,order_id,product_id,product_name,product_name_ar,product_name_ku,unit_price,quantity,line_total,destination,created_at,sale_unit,unit_cost,cost_total) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      );
      for (const line of input.items) {
        const p = products.get(line.productId)!;
        insertItem.run(
          randomUUID(),
          orderId,
          p.id,
          p.name,
          p.nameAr,
          p.nameKu,
          p.price,
          line.quantity,
          lineAmount(p.price, line.quantity),
          p.destination,
          now,
          p.saleUnit ?? "piece",
          p.purchaseCost ?? null,
          p.purchaseCost == null
            ? null
            : lineAmount(p.purchaseCost, line.quantity),
        );
      }
      this.db
        .prepare(
          "INSERT INTO cash_transactions(id,order_id,shift_id,amount_due,cash_received,change_given,created_by,created_at,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?)",
        )
        .run(
          randomUUID(),
          orderId,
          input.shiftId,
          quote.total,
          input.cashReceived,
          change,
          user.id,
          now,
          this.identity.deviceId,
          this.identity.branchId,
        );
      this.postFinancial(
        "SALE",
        quote.subtotal,
        orderId,
        input.shiftId,
        user.id,
        now,
        "Cash sale",
      );
      if (quote.serviceAmount > 0)
        this.postFinancial(
          "SERVICE",
          quote.serviceAmount,
          orderId,
          input.shiftId,
          user.id,
          now,
          "Service charge",
        );
      this.deductRecipes(orderId, input.items, user.id, now);
      this.createPrintJobs(
        orderId,
        orderNumber,
        input.items,
        products,
        quote,
        input.cashReceived,
        change,
        user.id,
        now,
      );
      this.db
        .prepare(
          "INSERT INTO audit_logs(id,user_id,device_id,event,entity_type,entity_id,new_value_json,metadata_json,timestamp,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?)",
        )
        .run(
          randomUUID(),
          user.id,
          this.identity.deviceId,
          "ORDER_PAID",
          "order",
          orderId,
          JSON.stringify({
            orderNumber,
            ...quote,
            cashReceived: input.cashReceived,
            change,
          }),
          JSON.stringify({ operationId: input.operationId }),
          now,
          this.identity.branchId,
        );
      return {
        id: orderId,
        orderNumber,
        ...quote,
        cashReceived: input.cashReceived,
        changeGiven: change,
        createdAt: now,
      };
    });
    return create.immediate();
  }
  private loadSaleProducts(items: CartLine[]): Map<string, Product> {
    const ids = [...new Set(items.map((x) => x.productId))];
    if (!ids.length) throw new Error("Cart is empty");
    const products = this.menu.productsByIds(ids);
    const map = new Map(products.map((p) => [p.id, p]));
    for (const id of ids) {
      const p = map.get(id);
      if (!p || !p.active || !p.available)
        throw new Error("A product is unavailable");
    }
    for (const line of items)
      assertQuantity(
        line.quantity,
        map.get(line.productId)!.saleUnit ?? "piece",
      );
    return map;
  }
  private buildQuote(
    items: CartLine[],
    products: Map<string, Product>,
  ): SaleQuote {
    const service = JSON.parse(
      (
        this.db
          .prepare("SELECT value_json FROM settings WHERE key='service'")
          .get() as { value_json: string }
      ).value_json,
    ) as { enabled: boolean; basisPoints: number };
    return quoteFromPrices(
      items,
      new Map([...products].map(([id, p]) => [id, p.price])),
      service.enabled ? service.basisPoints : 0,
    );
  }
  private postFinancial(
    type: string,
    amount: number,
    orderId: string,
    shiftId: string,
    userId: string,
    now: string,
    description: string,
  ): void {
    this.db
      .prepare(
        "INSERT INTO financial_transactions(id,transaction_type,amount,reference_type,reference_id,shift_id,created_by,created_at,description,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        type,
        amount,
        "ORDER",
        orderId,
        shiftId,
        userId,
        now,
        description,
        this.identity.deviceId,
        this.identity.branchId,
      );
  }
  private deductRecipes(
    orderId: string,
    items: CartLine[],
    userId: string,
    now: string,
  ): void {
    const recipeStatement = this.db.prepare(
      `SELECT pri.inventory_item_id itemId,pri.quantity_base quantityBase,ii.current_quantity_base currentQuantity FROM product_recipe_items pri JOIN product_recipes pr ON pr.id=pri.recipe_id JOIN inventory_items ii ON ii.id=pri.inventory_item_id WHERE pr.product_id=?`,
    );
    const allowNegative = JSON.parse(
      (
        this.db
          .prepare(
            "SELECT value_json FROM settings WHERE key='inventory.allowNegative'",
          )
          .get() as { value_json: string }
      ).value_json,
    ) as boolean;
    for (const line of items) {
      for (const recipe of recipeStatement.all(line.productId) as {
        itemId: string;
        quantityBase: number;
        currentQuantity: number;
      }[]) {
        const amount = Math.round(recipe.quantityBase * line.quantity);
        if (!Number.isSafeInteger(amount))
          throw new Error("Recipe deduction exceeds safe quantity range");
        const before = (
          this.db
            .prepare(
              "SELECT current_quantity_base value FROM inventory_items WHERE id=?",
            )
            .get(recipe.itemId) as { value: number }
        ).value;
        const after = before - amount;
        if (after < 0 && !allowNegative)
          throw new Error("Insufficient recipe inventory");
        this.db
          .prepare(
            "UPDATE inventory_items SET current_quantity_base=?,updated_at=?,version=version+1 WHERE id=?",
          )
          .run(after, now, recipe.itemId);
        this.db
          .prepare(
            "INSERT INTO inventory_movements(id,inventory_item_id,movement_type,quantity_base,before_quantity_base,after_quantity_base,reference_type,reference_id,created_by,created_at,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
          )
          .run(
            randomUUID(),
            recipe.itemId,
            "SALE",
            -amount,
            before,
            after,
            "ORDER",
            orderId,
            userId,
            now,
            this.identity.deviceId,
            this.identity.branchId,
          );
        this.db
          .prepare(
            "INSERT INTO order_inventory_usage(id,order_id,inventory_item_id,quantity_base,created_at) VALUES(?,?,?,?,?)",
          )
          .run(randomUUID(), orderId, recipe.itemId, amount, now);
      }
    }
  }
  private createPrintJobs(
    orderId: string,
    orderNumber: number,
    items: CartLine[],
    products: Map<string, Product>,
    quote: SaleQuote,
    cash: number,
    change: number,
    userId: string,
    now: string,
  ): void {
    const insert = this.db.prepare(
      `INSERT INTO print_jobs(id,order_id,printer_id,printer_type,job_type,payload_json,status,next_attempt_at,created_at,created_by,device_id,branch_id) VALUES(?,?,(SELECT id FROM printers WHERE printer_type=? AND active=1 LIMIT 1),?,?,?,?,?,?,?,?,?)`,
    );
    const full = items.map((x) => ({
      name: products.get(x.productId)!.name,
      nameKu: products.get(x.productId)!.nameKu,
      quantity: x.quantity,
      saleUnit: products.get(x.productId)!.saleUnit ?? "piece",
      unitPrice: products.get(x.productId)!.price,
      destination: products.get(x.productId)!.destination,
    }));
    insert.run(
      randomUUID(),
      orderId,
      "CASHIER",
      "CASHIER",
      "CUSTOMER_RECEIPT",
      JSON.stringify({
        orderNumber,
        createdAt: now,
        items: full,
        ...quote,
        cash,
        change,
      }),
      "PENDING",
      now,
      now,
      userId,
      this.identity.deviceId,
      this.identity.branchId,
    );
    for (const destination of ["KITCHEN", "CAFE"] as const) {
      const routed = full.filter((x) => x.destination === destination);
      if (routed.length)
        insert.run(
          randomUUID(),
          orderId,
          destination,
          destination,
          destination === "KITCHEN" ? "KITCHEN_TICKET" : "CAFE_TICKET",
          JSON.stringify({ orderNumber, items: routed }),
          "PENDING",
          now,
          now,
          userId,
          this.identity.deviceId,
          this.identity.branchId,
        );
    }
  }
}
