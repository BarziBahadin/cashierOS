export const soraniProductNamesMigration = {
  version: 3,
  name: "sorani_product_names",
  sql: `
ALTER TABLE products ADD COLUMN name_ku TEXT;
ALTER TABLE order_items ADD COLUMN product_name_ku TEXT;
`,
} as const;
