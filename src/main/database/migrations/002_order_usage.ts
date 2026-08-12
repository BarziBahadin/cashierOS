export const orderUsageMigration = {
  version: 2,
  name: "order_inventory_usage",
  sql: `
CREATE TABLE order_inventory_usage (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  inventory_item_id TEXT NOT NULL REFERENCES inventory_items(id),
  quantity_base INTEGER NOT NULL CHECK(quantity_base > 0),
  created_at TEXT NOT NULL
);
CREATE INDEX order_inventory_usage_order ON order_inventory_usage(order_id);
`,
} as const;
