# cashierOS Architecture

## Decisions

cashierOS is a local-first modular monolith. Electron's main process owns the database,
filesystem, printers, authentication sessions, and every business transaction. The
renderer is an untrusted presentation client and can call only typed preload commands.

```mermaid
flowchart TD
  R[React renderer] -->|typed command/query DTOs| P[context-isolated preload]
  P --> I[IPC controllers: validation + authorization]
  I --> S[Application services]
  S --> D[Domain policy and calculations]
  S --> X[Repository interfaces / Unit of Work]
  X --> Q[SQLite adapter - V1]
  S --> F[Filesystem / printing adapters]
  X -. replace adapter .-> PG[PostgreSQL / sync API - future]
```

### Process boundaries

- Renderer: views, input state, accessibility, and interaction telemetry. No Node access.
- Preload: a narrow, immutable `window.cashierOS` API; no generic IPC primitive.
- Main: validates every DTO, resolves a server-side session, checks permissions, and
  invokes services. It never trusts a user or money value supplied by the renderer.
- Services: transaction orchestration and business invariants.
- Repositories: persistence ports. SQL stays in SQLite implementations.
- Workers: durable print queue, log flushing, scheduled backup, and retention.

### Module structure

`Auth`, `Menu`, `Orders`, `Inventory`, `Accounting`, `Shifts`, `Printing`, `Reports`,
`Audit`, `Logging`, `Backup`, and `Settings` own their behavior but share one Unit of
Work. Money is stored as integer IQD minor units. Quantities are integer base units
(mg, ml, or pieces), preventing floating-point drift.

### Failure model

Paid-sale creation is idempotent by a client-generated operation ID. Business records,
ledger entries, stock movements, audit records, and initial print jobs are committed in
one SQLite transaction. Physical printing occurs only after commit. SQLite uses WAL,
foreign keys, a busy timeout, and explicit transactions. Financial data is immutable;
corrections are compensating records.

### Configuration and data directories

Runtime data belongs under Electron `userData`: `database/cashieros.db`,
`media/products`, `backups`, `logs`, and a non-secret `device.json`. Secrets and PINs
are never stored in settings; passwords/PINs use Argon2id hashes.
