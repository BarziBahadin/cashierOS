export const weightedCostsMigration = {
  version: 5,
  name: "weighted_products_and_sale_costs",
  sql: `
ALTER TABLE products ADD COLUMN sale_unit TEXT NOT NULL DEFAULT 'piece' CHECK(sale_unit IN ('piece','kg'));
ALTER TABLE products ADD COLUMN purchase_cost INTEGER CHECK(purchase_cost >= 0);
ALTER TABLE order_items ADD COLUMN sale_unit TEXT NOT NULL DEFAULT 'piece' CHECK(sale_unit IN ('piece','kg'));
ALTER TABLE order_items ADD COLUMN unit_cost INTEGER CHECK(unit_cost >= 0);
ALTER TABLE order_items ADD COLUMN cost_total INTEGER CHECK(cost_total >= 0);
`,
} as const;
