# Delivery Roadmap

## V1 phases

1. Foundation: Electron/React, migrations, device identity, setup/login, permissions,
   audit and interaction logging.
2. Menu and POS: category/product/image administration, availability, cart, cash sale,
   service charge, immutable history.
3. Printing: configuration, route snapshots, durable queue, retries and reprints.
4. Inventory: base-unit items, recipes, purchases, movements, waste/adjustments.
5. Accounting: financial ledger, shifts, expenses and cash in/out.
6. Reports: standard date presets and useful PDF/XLSX exports.
7. Administration: user permissions, logs, backup/restore, first-run completion.
8. Hardening: crash/power-loss, corrupted backup, printer/USB interruption, scale,
   installer signing, recovery drills, and restaurant acceptance testing.

Each phase exits only after unit tests, SQLite integration tests, type checking, build,
and migration-from-prior-release checks pass.

## Future implementation (not V1 UI)

Dine-in/takeaway, tables, advanced order and kitchen notes, advanced refund/void,
detailed expense categories, enhanced waste, low-stock notifications and automatic
availability, advanced printer monitoring, encrypted online backup, multi-POS sync,
multi-branch operation, central server/PostgreSQL, remote owner dashboard, online
reports, mobile management, card/terminal payments, Apple Pay, and Google Pay.
