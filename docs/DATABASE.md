# Database Design

SQLite is the V1 adapter. Migrations are ordered, checksummed, transactional, and
recorded in `schema_migrations`. UUID text primary keys, ISO-8601 UTC timestamps,
device/branch ownership, optimistic `version`, and sync metadata make rows portable.

```mermaid
erDiagram
  roles ||--o{ users : grants
  roles ||--o{ role_permissions : contains
  permissions ||--o{ role_permissions : maps
  users ||--o{ cashier_shifts : opens
  categories ||--o{ products : contains
  products ||--o{ product_recipe_items : consumes
  inventory_items ||--o{ product_recipe_items : ingredient
  cashier_shifts ||--o{ orders : includes
  orders ||--|{ order_items : snapshots
  orders ||--o{ cash_transactions : paid_by
  orders ||--o{ financial_transactions : posts
  orders ||--o{ inventory_movements : causes
  orders ||--o{ print_jobs : creates
  printers ||--o{ print_jobs : targets
  purchases ||--|{ purchase_items : contains
  inventory_items ||--o{ purchase_items : receives
  inventory_items ||--o{ inventory_movements : ledger
  users ||--o{ audit_logs : performs
```

## Important invariants

- `orders.operation_id` is unique per device; retries return the existing sale.
- `order_items` snapshot product name, unit price, quantity, and destination.
- `orders` snapshot service percentage/amount. Historical totals never use settings.
- Monetary columns are integer and non-negative unless a ledger type permits a sign.
- Inventory `current_quantity_base` is a cached balance updated only alongside a
  movement containing before and after values.
- Print payloads are immutable snapshots. Reprints create new jobs linked to a source.
- `order_inventory_usage` snapshots recipe consumption at sale time so a later void
  restores exactly what the original sale consumed, even after recipe edits.
- Paid orders and all ledgers are never deleted. Voids/corrections are explicit events.

## Transaction boundaries

Sale, purchase, adjustment, shift close, and restore bookkeeping each use a Unit of
Work. Non-critical system interactions may be buffered, but audit events that prove a
money, stock, permission, printer, or backup change commit synchronously.

## Index strategy

Indexes cover order creation/status/shift, movement item/time/reference, financial
time/type/shift, print status/created time, and audit/system-log user/event/module/time.
Log retention is policy-driven; audit and financial records are retained indefinitely.

## PostgreSQL migration

Repositories use portable types and named parameters. SQLite-specific pragmas and
backup operations live in its adapter. A future PostgreSQL adapter maps UUID and JSON
to native types. Dual-writing is forbidden; migration uses a verified snapshot,
row-count/checksum reconciliation, then a controlled cutover. Schema changes remain
forward-only and additive before destructive cleanup releases.
