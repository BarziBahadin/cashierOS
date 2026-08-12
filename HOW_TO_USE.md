# How to Use cashierOS

cashierOS is an offline restaurant point-of-sale and management application. It keeps
orders, users, stock, accounting, logs, printer jobs, and backups on the local computer.
The current version uses Iraqi dinars (IQD) and cash payments.

## Contents

1. [Start cashierOS](#1-start-cashieros)
2. [First-time setup](#2-first-time-setup)
3. [Sign in and sign out](#3-sign-in-and-sign-out)
4. [Admin and cashier access](#4-admin-and-cashier-access)
5. [Prepare the restaurant](#5-prepare-the-restaurant)
6. [Open a cashier shift](#6-open-a-cashier-shift)
7. [Create and complete an order](#7-create-and-complete-an-order)
8. [Receipt preview and printing](#8-receipt-preview-and-printing)
9. [Close a cashier shift](#9-close-a-cashier-shift)
10. [Dashboard](#10-dashboard)
11. [Orders](#11-orders)
12. [Menu management](#12-menu-management)
13. [Inventory and recipes](#13-inventory-and-recipes)
14. [Purchases](#14-purchases)
15. [Accounting](#15-accounting)
16. [Reports](#16-reports)
17. [Users and permissions](#17-users-and-permissions)
18. [Printers and print queue](#18-printers-and-print-queue)
19. [System and audit logs](#19-system-and-audit-logs)
20. [Backup and restore](#20-backup-and-restore)
21. [Restaurant settings](#21-restaurant-settings)
22. [Recommended daily routine](#22-recommended-daily-routine)
23. [Troubleshooting](#23-troubleshooting)
24. [Developer commands](#24-developer-commands)

## 1. Start cashierOS

For local development:

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
```

For a Windows installer, run this on a Windows build computer:

```bash
npm run package:win
```

The installer is created under `dist/`.

## 2. First-time setup

The first launch displays the setup screen. Enter:

- **Restaurant name:** The name printed on receipt previews.
- **Your name:** The first administrator's display name.
- **Admin username:** At least three characters. `admin` is a common choice.
- **Admin password:** At least eight characters.
- **Currency:** IQD.
- **Service charge:** The percentage added to orders. Enter `0` to disable it.

Select **Complete setup** when finished.

> cashierOS does not ship with a default administrator password. The credentials are
> the ones created during first-time setup.

Write the administrator username and password down and keep them somewhere secure.

## 3. Sign in and sign out

To sign in:

1. Enter the username created by an administrator.
2. Enter the user's password or PIN.
3. Select **Open cashierOS**.

To sign out, select the logout icon next to the current user's name at the bottom of
the sidebar.

If a user cannot sign in, check that the account is active and that the password or PIN
is correct. An administrator can edit the account from **Users**.

## 4. Admin and cashier access

### Administrator

An administrator can access every module by default:

- Dashboard
- POS
- Orders
- Menu
- Inventory
- Purchases
- Accounting
- Reports
- Shifts
- Users
- Printers
- System Logs
- Audit Logs
- Backup & Restore
- Settings

### Cashier

A cashier normally sees:

- POS
- Orders
- Shifts

An administrator can change individual permissions from **Users → Permissions**. The
sidebar only shows modules the signed-in user is allowed to access.

Use the panel button beside the cashierOS logo to collapse the sidebar to icons. Select
it again to expand the module names. cashierOS remembers this choice on the computer.

## 5. Prepare the restaurant

Before taking the first order, complete these tasks:

1. Create menu categories.
2. Create menu items and assign each item to `KITCHEN` or `CAFE`.
3. Add inventory ingredients if stock tracking is needed.
4. Attach recipes to menu items if sales should deduct stock.
5. Add Cashier, Kitchen, and Cafe printers if automatic printing is required.
6. Create cashier accounts.
7. Open a cashier shift.

The **Dashboard** displays a first-run checklist when important configuration is
missing.

## 6. Open a cashier shift

A cashier must have an open shift before completing a sale.

1. Open **POS**.
2. Select **Open shift**.
3. Enter the cash already inside the drawer.
4. Enter `0` if the drawer is empty.
5. Select **Open shift** in the form.

Open one shift when a cashier begins work. Do not create a new shift for every order.

Only one open shift is needed for that cashier's working period. The green shift status
on the POS confirms that the shift is open.

## 7. Create and complete an order

1. Open **POS**.
2. Select a category on the left.
3. Select a product to add it to the current order.
4. Use the plus and minus buttons to change quantities.
5. Use **Clear** to empty the order if necessary.
6. Review the subtotal, service charge, and total.
7. Select **Complete cash sale**.

The current quick-checkout flow records an exact-cash payment equal to the order total.
There is no separate cash-received or change calculation field.

Completing a sale performs all of these actions together:

- Saves the paid order.
- Saves item names, quantities, and prices as historical snapshots.
- Posts the cash and financial records.
- Deducts recipe ingredients from inventory.
- Creates customer, kitchen, and café print jobs.
- Adds an audit record.
- Opens the receipt preview.

If any required part fails, the transaction is rolled back instead of saving a partial
sale.

## 8. Receipt preview and printing

After a sale is completed, cashierOS opens a receipt preview showing:

- Restaurant name
- Order number
- Date and time
- Products and quantities
- Subtotal
- Service charge
- Total and cash amount

Select **Print** to open the browser or operating-system print dialog. The print layout
is designed for an 80 mm receipt. Select **Close** to return to the POS.

Cashier receipt dates use the fixed `DD/MM/YY HH:MM` format. For example, 11 August
2026 at 14:05 appears as `11/08/26 14:05`.

The receipt preview works in the web interface. Direct network printing and silent
system-printer output require the Electron desktop application.

## 9. Close a cashier shift

At the end of a cashier's work period:

1. Count all physical cash in the drawer.
2. Open **Shifts**.
3. Find the open shift.
4. Select **Close shift**.
5. Enter the actual cash counted in IQD.

The shift table records:

- **Opening:** Cash entered when the shift was opened.
- **Expected:** Opening cash plus sales and cash-in, minus refunds, cash-out, and
  expenses.
- **Actual:** Cash physically counted at closing.
- **Difference:** Actual cash minus expected cash.

A difference of `0 IQD` means the drawer balances. A negative difference means the
drawer is short; a positive difference means it contains extra cash.

## 10. Dashboard

The Dashboard shows today's operational summary:

- Sales today
- Service charge today
- Paid orders
- Open shifts
- Failed print jobs
- Low-stock items
- Recent orders

It also shows the first-run checklist until menu, inventory, printer, and shift setup is
complete.

## 11. Orders

The **Orders** screen contains the paid-order history, including cashier, item count,
subtotal, service charge, total, status, and time.

### Reprint an order

Select **Reprint**. cashierOS creates a new audited print job without changing the
original order.

### Void an order

1. Select **Void** on a paid order.
2. Enter the reason.
3. Confirm the warning.
4. Enter an administrator password or PIN.

Voiding does not delete the original order. It creates compensating cash, accounting,
and stock records and changes the order status to `VOIDED`.

## 12. Menu management

Open **Menu** as an administrator.

### Add a category

1. Select **Category**.
2. Enter its name.
3. Optionally enter an Arabic name.
4. Enter the display order.
5. Select **Save category**.

Lower display-order numbers appear first.

### Edit a category

1. Select **Edit categories**.
2. Enter the category name to edit.
3. Change the name or display order.
4. Choose whether the category remains active.

### Add a menu item

1. Select **Menu item**.
2. Enter the English name and, optionally, the Kurdish Sorani name.
3. Select a category.
4. Enter the price in IQD.
5. Choose `KITCHEN` or `CAFE` as the preparation station.
6. Enter the display order.
7. Select **Save menu item**.

### Product controls

- **Recipe:** Connect the product to inventory ingredients.
- **Edit:** Change its English or Kurdish Sorani name, price, station, or display
  order.
- **Out of stock / Make available:** Temporarily control whether it can be sold.
- **Hide / Activate:** Control whether it appears in the menu.
- **Image:** Upload a local product image. cashierOS optimizes it to a 600 px WebP.

`Out of stock` keeps the item visible but unavailable. `Hide` removes it from the active
cashier menu.

The Sorani name is searchable on the POS and appears below the English product name on
the POS card and customer receipt. Sorani input is right-to-left and is stored separately
from the English name. Raw TCP ESC/POS output requires a printer with Kurdish/UTF-8 font
support; the Windows and web receipt layouts use system fonts.

## 13. Inventory and recipes

### Add an inventory item

1. Open **Inventory**.
2. Select **Item**.
3. Enter the ingredient name.
4. Enter a unit such as `kg`, `g`, `liter`, `ml`, `piece`, `box`, or `bottle`.
5. Enter the minimum quantity and cost in the requested base unit.

Weight is stored in `mg`, volume in `ml`, and countable products in `piece` base units.

### Adjust stock

Select **Adjust** and choose a movement type:

- `MANUAL_IN`: Add stock.
- `MANUAL_OUT`: Remove stock.
- `WASTE`: Record wasted stock.
- `CORRECTION`: Correct an inaccurate balance.

Enter the quantity in the item's base unit and add a useful reason. Every adjustment is
saved as a stock movement rather than silently replacing the balance.

Use **View movements** to inspect the stock ledger. Use **Edit** to change the item's
name, minimum level, cost, or active status.

### Add a recipe

1. Create the inventory ingredients first.
2. Open **Menu**.
3. Select **Recipe** beside a product.
4. Enter ingredients as `Ingredient:quantity`, separated by commas.

Example:

```text
Chicken:150000, Bread:1, Cheese:1
```

Quantities use each inventory item's base unit. When the product is sold, the recipe
quantity is multiplied by the sold quantity and deducted from stock.

Negative stock is rejected by default. It can be enabled from **Settings**, but this is
not recommended for normal operation.

## 14. Purchases

Purchases add stock and post a matching financial record in one transaction.

1. Create the inventory item first.
2. Open **Purchases**.
3. Select **Purchase**.
4. Enter the inventory item name exactly as shown.
5. Enter the supplier name.
6. Enter the quantity in the item's base unit.
7. Enter the total line cost in IQD.

The purchase appears in purchase history, inventory movements, and accounting.

## 15. Accounting

The **Accounting** screen summarizes the last 30 days:

- Sales
- Service charges
- Purchases
- Expenses
- Estimated result

Available actions:

- **Cash in:** Record money added to restaurant cash.
- **Cash out:** Record money removed from restaurant cash.
- **Expense:** Record an operating expense.

Enter an IQD amount and a clear description for each manual entry. These records affect
the financial ledger and shift expected-cash calculations where applicable.

## 16. Reports

Use **Reports** for management summaries. Available ranges are:

- Today
- Yesterday
- Last 7 days
- Last 30 days
- Custom inclusive dates

Reports include sales totals, order counts, average order, product sales, category
sales, inventory, purchases, shifts, and financial data.

Select **Export PDF** for a printable management report or **Export XLSX** for a
structured workbook.

## 17. Users and permissions

### Add a user

1. Open **Users**.
2. Select **User**.
3. Enter the display name and username.
4. Choose `Cashier` or `Administrator`.
5. Enter a password of at least eight characters, a PIN of 4–8 digits, or both.
6. Keep **User can sign in** selected.
7. Select **Save user**.

### Edit a user

Select **Edit** beside the account. You can change the name, username, role, password,
PIN, and active status. Leave password and PIN blank to keep the current credentials.

### Change permissions

Select **Permissions**, enable or disable the required modules, then select **Save
permissions**.

Important permission examples:

- `pos.use`: Use the POS.
- `orders.read`: View orders.
- `orders.reprint`: Reprint receipts.
- `orders.void`: Void paid orders.
- `shifts.use`: Open and close shifts.
- `menu.manage`: Manage categories, products, and recipes.
- `inventory.manage`: Manage inventory and purchases.
- `accounting.manage`: Access accounting.
- `reports.read`: Access reports and exports.
- `users.manage`: Manage users and permissions.
- `printers.manage`: Manage printers and the print queue.
- `backup.manage`: Create and restore backups.
- `settings.manage`: Change restaurant settings.

Do not disable your only administrator or remove its Users permission until another
working administrator account exists.

## 18. Printers and print queue

cashierOS supports three logical destinations:

- `CASHIER`: Customer receipts.
- `KITCHEN`: Food preparation tickets.
- `CAFE`: Drink and café preparation tickets.

### Add a TCP network printer

1. Open **Printers**.
2. Select **Printer**.
3. Enter `CASHIER`, `KITCHEN`, or `CAFE`.
4. Enter `TCP` as the connection.
5. Enter a friendly printer name.
6. Enter the printer's IP address, for example `192.168.1.50`.

TCP printing uses the standard ESC/POS port `9100`. The computer and printer must be on
the same reachable network, and the printer should have a fixed IP address.

### Add a Windows printer

1. Install the printer in Windows first.
2. Open **Printers → Printer**.
3. Choose its destination.
4. Enter `WINDOWS` as the connection.
5. Enter a friendly name.
6. Enter the exact Windows system printer name.

### Test and monitor printers

Select **Test print** after saving a printer. The printer card shows queued and failed
job counts and its last successful print time.

Only one active printer is used for each destination. Adding another active printer for
the same destination disables the previous one.

The worker checks the durable queue approximately every 1.5 seconds. Failed jobs retry
with increasing delays, up to eight automatic attempts. A sale remains valid even when
printing fails. Select **Retry** in the queue to restart a failed job manually.

Direct TCP and silent system printing work in the Electron desktop application, not a
normal browser. In a browser, use the completed-sale receipt preview and its **Print**
button.

## 19. System and audit logs

### System Logs

System Logs record operational events such as screen opens and button interactions.
Use the filter to search by date, user, module, action, event, order, or entity.

### Audit Logs

Audit Logs record important business changes, including the user, entity, action,
metadata, and timestamp. Examples include user changes, order voids, printer changes,
stock adjustments, and backup operations.

Logs should be reviewed when investigating unexpected changes or user activity.

## 20. Backup and restore

### Create a local backup

1. Open **Backup & Restore**.
2. Select **Create backup**.
3. Wait for verification to finish.
4. Confirm that the record shows a verified status and size.

### Back up to USB

1. Connect the USB drive.
2. Select **Backup to USB**.
3. Choose the destination folder in the operating-system picker.
4. Wait for verification before removing the drive.

### Restore a backup

1. Close active restaurant work where practical.
2. Open **Backup & Restore**.
3. Select **Restore backup**.
4. Confirm the warning.
5. Enter an administrator password or PIN.
6. Choose the backup archive.

Before replacement, cashierOS checks the archive, hashes, database integrity, and
schema compatibility and creates an emergency backup. The application restarts after a
successful restore.

Automatic backup checks run at startup and every six hours. Managed retention keeps up
to 7 daily, 4 weekly, and 12 monthly verified backups.

Create a backup before large menu changes, user changes, upgrades, or restore testing.

## 21. Restaurant settings

Open **Settings** to change:

- **Restaurant name:** Used by cashierOS and receipt previews.
- **Receipt footer:** Text intended for printed receipts.
- **Currency:** Normally `IQD` in this version.
- **Service charge %:** Enter `0` to disable the service charge.
- **Allow negative stock:** Enter `true` or `false`.

Select **Save** beside each individual setting. Paid orders retain their original price
and service snapshots after settings change.

## 22. Recommended daily routine

### Opening

1. Start cashierOS.
2. Sign in.
3. Check Dashboard warnings.
4. Check printer status and run a test print if necessary.
5. Confirm menu availability and stock.
6. Open the cashier shift with the drawer's starting cash.

### During service

1. Create orders in POS.
2. Review totals before completing sales.
3. Confirm the receipt preview or print it.
4. Monitor low stock and failed print jobs.
5. Record purchases, expenses, cash-in, and cash-out when they happen.

### Closing

1. Finish outstanding orders.
2. Count the drawer.
3. Close the cashier shift.
4. Review the difference and accounting summary.
5. Review failed print jobs.
6. Create and verify a backup.
7. Sign out.

## 23. Troubleshooting

### The application shows a white screen

1. Close cashierOS completely.
2. Start it again.
3. For development, stop and rerun `npm run dev`.
4. If an error screen appears, record its exact message.
5. Do not delete the application data directory as a first troubleshooting step.

### A button appears to do nothing

Restart cashierOS to ensure the latest build is loaded. Current workflows use in-app
dialogs instead of unsupported browser prompts. If the problem remains, check **System
Logs** for the button event and record the screen and button name.

### I cannot see Accounting or another module

The signed-in account does not have the required permission. Sign in as an administrator
and enable it from **Users → Permissions**.

### I cannot sign in as administrator

There is no default password. Use the username and password created on the first-run
screen. Another active administrator can reset the account from **Users**.

### I cannot complete a sale

Check that:

- A cashier shift is open.
- The cart contains at least one available product.
- Required recipe stock is available.
- The account has `pos.use` and `shifts.use` permissions.

Printer failure does not cancel a valid sale.

### A product is disabled

An administrator may have marked it out of stock, hidden it, or its recipe may not have
enough inventory. Check **Menu** and **Inventory**.

### A printer does not print

1. Run **Test print**.
2. Confirm the correct destination.
3. For TCP, verify the IP address, network, and port `9100`.
4. For Windows, verify the exact installed printer name.
5. Check the print queue status and attempt count.
6. Fix the connection, then select **Retry**.
7. Use the receipt preview's **Print** button as a temporary fallback.

### A report export does not appear

Repeat the export and choose an accessible destination in the operating-system save
dialog. Confirm the user has `reports.read` permission.

### Stock was not deducted

Confirm that the sold product has a recipe and that recipe ingredient names and base
quantities are correct. Products without recipes do not deduct inventory.

### Restore is rejected

Use a verified cashierOS backup, ensure the file is accessible, and enter a current
administrator password or PIN. cashierOS rejects corrupted, incompatible, or modified
archives to protect the active database.

## 24. Developer commands

Run the automated tests:

```bash
npm test
```

Check TypeScript:

```bash
npm run typecheck
```

Create the production build:

```bash
npm run build
```

The test command rebuilds SQLite for the host Node runtime. The build command rebuilds
it for Electron after compilation.

## Important operating rules

- Do not share administrator credentials with cashier accounts.
- Do not delete paid orders to correct a mistake; use the authorized void workflow.
- Do not unplug a USB drive while a backup is being created or verified.
- Do not remove the local database or application-data directory without a verified
  backup.
- Keep printer IP addresses fixed so TCP printer configuration does not change.
- Close every cashier shift after counting the drawer.
- Review and resolve failed printer jobs and low-stock warnings daily.
