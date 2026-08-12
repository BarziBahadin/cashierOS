# cashierOS System Source of Truth

## Product and V1 topology

cashierOS is a fully offline Windows restaurant POS. One Electron application owns a
local SQLite database, optimized product media, backups, and three logical printer
destinations. Cash is the only V1 payment method. IQD amounts are stored as integers.

The authoritative architecture, schema policy, printing lifecycle, restore protocol,
and security controls live in [ARCHITECTURE.md](./ARCHITECTURE.md),
[DATABASE.md](./DATABASE.md), [PRINTING.md](./PRINTING.md),
[BACKUP_RESTORE.md](./BACKUP_RESTORE.md), and [SECURITY.md](./SECURITY.md).

## Current V1 modules

- First-run restaurant/admin setup; username/password or PIN login.
- Permission-backed Admin and Cashier navigation.
- One authoritative menu: ordered categories, products, image references, active and
  available flags, preparation destinations, and ingredient recipes.
- Touch POS, cash tender/change, snapshotted service charge, paid order history.
- Durable customer/kitchen/cafe jobs, queue visibility, retry, and audited reprint.
- Inventory balances backed by a movement ledger; purchases and recipe deductions.
- Cash shifts and restaurant-focused financial ledger.
- Date-filtered reports and PDF/XLSX adapters.
- Separate synchronous audit and buffered system-interaction logs.
- Verified local/USB backup, retention, and emergency-protected restore.

## Delivered application surfaces

The Admin shell exposes Dashboard, POS, Orders, Menu, Inventory, Purchases,
Accounting, Reports, Shifts, Users/Permissions, Printers/Queue, System Logs, Audit
Logs, Backup/Restore, and Settings. Cashiers receive only POS, their permitted order
history, and their own shifts. Navigation visibility and main-process authorization use
the same database permission codes.

Menu administration supports category ordering/activation, product editing,
active-versus-available state, Kitchen/Cafe routing, optimized 600×600 WebP images,
and base-unit recipes. Report presets cover Today, Yesterday, 7 days, 30 days, and
custom inclusive dates. PDF management reports and structured XLSX workbooks include
orders, products, categories, inventory, purchases, shifts, and financial ledgers.

The background printer worker leases durable jobs, recovers expired leases, applies
capped retry backoff, and dispatches to Windows spooler names or TCP ESC/POS port 9100.
Manual test prints and receipt reprints are explicit actions. Automatic verified backup
runs maintain 7 daily, 4 weekly, and 12 monthly archives; USB destinations are selected
through the operating-system folder chooser. Restore verifies archive paths, manifest,
schema compatibility, SHA-256, and SQLite integrity, then creates an emergency backup
before replacement and restart.

## Roles and permissions

Admin is initially granted every permission. Cashier receives POS access, permitted
order history/reprint, shift operations, and logout. Permissions are database records
and enforced by IPC controllers/services. High-risk actions can require a scoped Admin
PIN override even when the screen is already open.

## Order lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PAID: one atomic complete-sale transaction
  DRAFT --> [*]: abandoned; no financial effect
  PAID --> VOIDED: authorized compensating workflow
  PAID --> PAID: audited receipt reprint only
```

```mermaid
sequenceDiagram
  participant UI
  participant S as OrderService
  participant U as UnitOfWork
  UI->>S: Complete cash sale + operation UUID
  S->>S: authorize, load prices/recipes/settings, validate tender
  S->>U: begin immediate transaction
  S->>U: order + item snapshots + cash/financial ledgers
  S->>U: stock balances + movements + audit + routed jobs
  U-->>S: commit or rollback everything
  S-->>UI: canonical paid order and change
```

## Menu, inventory, and accounting rules

`active=false` hides a product; `available=false` retains it as out of stock. Recipes
reference inventory base units. A paid item quantity multiplies each recipe amount;
the cached balance and immutable SALE movement update together. Negative stock policy
is an explicit restaurant setting and defaults to reject.

Each sale posts separate SALE and SERVICE financial transactions so management can
report them independently. Purchases, expenses, cash in/out, and future refunds use the
same append-only ledger. Shift expected cash is opening + cash sales + cash in - refunds

- cash out. Actual cash and difference are snapshotted at close.

## Audit and interaction logging

Audit logs prove important state changes with actor, entity, before/after, metadata,
device, and session. System logs capture meaningful navigation/button actions and
operational events. Indexed, buffered interaction logging must not delay checkout;
critical audit writes participate in the originating transaction.

## Migrations and releases

Every release runs pending forward-only migrations before opening the UI and refuses a
database newer than itself. A verified pre-migration backup is required for non-additive
changes. Release validation includes a clean install, upgrade fixture, integrity check,
and rollback/recovery drill. Windows artifacts are code-signed for production.

## Future local-first synchronization

```mermaid
flowchart TD
  P1[POS 1 / SQLite + outbox] <-->|idempotent sync API| C[Central service]
  P2[POS 2 / SQLite + outbox] <-->|idempotent sync API| C
  C --> PG[(PostgreSQL)]
  C --> R[Remote reporting]
```

UUIDs, branch/device IDs, UTC timestamps, versions, tombstones, and immutable ledgers
prepare V1 data. Future sync will use an outbox/inbox, idempotency keys, server cursors,
and explicit conflict policy: immutable financial events merge; configuration uses
version checks and surfaced conflicts. Sync is not implemented in V1.

## Future implementation

The document-only backlog is maintained in [ROADMAP.md](./ROADMAP.md). It includes
dine-in/table workflows, richer notes/refunds/voids/waste/stock automation, advanced
printer monitoring, cloud backup, multi-POS/branch/server/remote/mobile capabilities,
and all non-cash payment integrations. None belong in the current UI.
