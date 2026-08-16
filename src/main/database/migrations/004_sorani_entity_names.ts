export const soraniEntityNamesMigration = {
  version: 4,
  name: "sorani_entity_names",
  sql: `
ALTER TABLE categories ADD COLUMN name_ku TEXT;
ALTER TABLE inventory_items ADD COLUMN name_ku TEXT;
`,
} as const;
