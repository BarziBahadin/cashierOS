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
6. [Open a cash drawer](#6-open-a-cash-drawer)
7. [Create and complete an order](#7-create-and-complete-an-order)
8. [Receipt preview and printing](#8-receipt-preview-and-printing)
9. [Close a cash drawer](#9-close-a-cash-drawer)
10. [Dashboard](#10-dashboard)
11. [Orders](#11-orders)
12. [Menu management](#12-menu-management)
13. [Inventory and recipes](#13-inventory-and-recipes)
14. [Stock receiving and daily costs](#14-stock-receiving-and-daily-costs)
15. [Reports & Accounting](#15-reports--accounting)
16. [Report ranges and exports](#16-report-ranges-and-exports)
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

### Change between English and Kurdish (Sorani)

Select the **EN / کوردی** language button on the sign-in screen or in the left
sidebar. Kurdish mode translates the interface and changes the layout to right-to-left.
Select **EN** to return to English. cashierOS remembers the selected language on this
computer.

Menu categories, menu items, and inventory ingredients have separate **Name** and
**Kurdish name (Sorani)** fields. Fill in the Kurdish field to show that name while the
system is in Kurdish mode. If a Kurdish name is empty, cashierOS safely shows the
English name instead. Existing records therefore continue to work after upgrading.

## 4. Admin and cashier access

### Administrator

An administrator can access every module by default:

- Dashboard
- POS
- Orders
- Menu
- Inventory
- Reports & Accounting
- Cash Drawer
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
- Cash Drawer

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

## 6. Open a cash drawer

A cashier must have an open shift before completing a sale.

1. Open **POS**.
2. Select **Open cash drawer**.
3. Enter the cash already inside the drawer.
4. Enter `0` if the drawer is empty.
5. Select **Open cash drawer** in the form.

Open one shift when a cashier begins work. Do not create a new shift for every order.

Only one open shift is needed for that cashier's working period. The green shift status
on the POS confirms that the shift is open.

## 7. Create and complete an order

1. Open **POS**.
2. Select a category on the left.
3. Select a product to add it to the current order.
4. For items sold by kg, enter a weight such as `1.250`. Click the weight in the cart to edit it. For pieces, use the plus and minus buttons.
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

## 9. Close a cash drawer

At the end of a cashier's work period:

1. Count all physical cash in the drawer.
2. Open **Cash Drawer**.
3. Find the open shift.
4. Select **Close cash drawer**.
5. Review the displayed purchase cost per kg or piece for each sold product. Keep it or edit it for this drawer.
6. Enter the actual cash counted in IQD.
7. Select **Confirm costs & close drawer**.

The reviewed costs apply to all paid sales of that product in this drawer and become
its default for future sales. Older closed drawers retain their cost snapshots.
Leave a cost blank to preserve the existing sale costs. Unknown costs remain unknown;
reports show incomplete profit rather than treating missing costs as zero.
Cancelling the dialog saves nothing. Recorded costs in open drawers are provisional
until the closing review.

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
2. Enter its English name.
3. Optionally enter its Kurdish Sorani name.
4. Enter the display order.
5. Select **Save category**.

Lower display-order numbers appear first.

### Edit a category

1. Select **Edit categories**.
2. Find the category in the editable table.
3. Change its English name, Kurdish Sorani name, display order, or active state
   directly in that row.
4. Edit any other category rows that need changes.
5. Select **Save changes** once to save the table.

### Add a menu item

Choose **Sold by → Weight (kg, up to 3 decimals)** for fish sold by weight, or
**Fixed quantity (pieces)** for whole items. Enter selling price and purchase cost
per selected unit. Existing products default to pieces and an unrecorded product cost.
A unit cannot be changed while that product has paid sales in an open drawer.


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

The inventory system tracks ingredients and supplies rather than finished menu
products. Three kinds of records work together:

- **Inventory item:** Something the restaurant owns and consumes, such as chicken,
  bread, cheese, milk, coffee beans, or cups. It stores the current stock, measuring
  unit, low-stock level, latest purchase cost, and active status.
- **Menu item:** Something sold to a customer, such as a Chicken Burger, Latte, Pizza,
  or Tea. It has a selling price but does not hold stock directly.
- **Recipe:** Connects a menu item to the inventory ingredients it consumes. A menu
  item without a recipe can still be sold, but its sale does not deduct inventory.

Example relationship:

```text
Chicken Burger
├── Chicken: 150,000 mg
├── Bread: 1 piece
└── Cheese: 1 piece
```

### Add an inventory item

1. Open **Inventory**.
2. Select **Item**.
3. Enter the English ingredient or supply name and, optionally, its Kurdish Sorani
   name.
4. Select `kg`, `g`, `liter`, `ml`, `piece`, `box`, or `bottle` from the unit
   dropdown.
5. Enter the low-stock level in the displayed base unit.
6. Enter the purchase cost in IQD if it is already known.
7. Keep **Item is active** selected and choose **Save item**.

A new inventory item starts with a current stock balance of zero. Creating or editing
the item does not receive stock. Use **Adjust stock → Manual in** to add a quantity.

### Units and base units

All stock calculations use integer base units:

| Selected unit | Stored base unit |
| ------------- | ---------------- |
| `kg`          | `mg`             |
| `g`           | `mg`             |
| `liter`       | `ml`             |
| `ml`          | `ml`             |
| `piece`       | `piece`          |
| `box`         | `piece`          |
| `bottle`      | `piece`          |

For example, 2 kg of chicken is entered and stored as `2,000,000 mg`. This prevents
floating-point quantity errors. cashierOS does not currently convert boxes or bottles
into a configurable number of pieces.

### Current balance and movement history

The Inventory table shows the current balance. Every quantity change also creates a
permanent inventory movement containing:

- Movement type and signed quantity
- Balance before and after the change
- Related order, purchase, or adjustment
- User, date, and time
- An adjustment reason when applicable

Select **View movements** to inspect this history. A typical item may show:

```text
PURCHASE    +5,000,000    0 → 5,000,000
SALE          -300,000    5,000,000 → 4,700,000
WASTE          -50,000    4,700,000 → 4,650,000
RETURN         +150,000    4,650,000 → 4,800,000
```

### Adjust stock

Select **Adjust** beside an inventory item. Complete the adjustment type, quantity, and
reason in the popup form:

- `MANUAL_IN`: Add stock.
- `MANUAL_OUT`: Remove stock.
- `WASTE`: Record wasted stock.
- `CORRECTION`: Add a positive correction.

Enter the quantity in the item's base unit and add a useful reason. Every adjustment is
saved as a stock movement rather than silently replacing the balance.

`CORRECTION` currently adds the entered quantity; it does not set the balance to a new
number. Use `MANUAL_OUT` for a downward correction. Manual removals and waste cannot
make the balance negative.

Use **Edit** to change the item's name, unit, minimum level, cost, or active status.

### Low-stock warnings

An active item is considered low when:

```text
current stock <= low-stock level
```

Low stock appears on the Inventory screen and contributes to the Dashboard low-stock
count. It is a warning only: it does not automatically change related menu items to
**Out of stock**. Menu availability is controlled separately.

### Delete an inventory item

Use **Delete** to remove an unused item from the active inventory list. The item must
have a zero balance and must first be removed from every product recipe. Historical
purchase, movement, and audit records are retained.

### Add a recipe

1. Create the inventory ingredients first.
2. Open **Menu**.
3. Select **Recipe** beside a product.
4. Select an ingredient from the dropdown in the first row.
5. Enter the quantity required for one menu item in that ingredient's base unit.
6. Select **Add ingredient** for every additional ingredient.
7. Use the trash button to remove an unwanted row.
8. Select **Save recipe**.

Each ingredient can appear only once in a recipe. Saving replaces the product's
previous recipe. Saving with no ingredient rows means that future sales of the product
will not deduct inventory.

Example recipe form:

```text
Ingredient: Chicken    Quantity: 150,000 mg
Ingredient: Bread      Quantity: 1 piece
Ingredient: Cheese     Quantity: 1 piece
```

### Inventory deduction during a sale

Stock is not reserved or deducted when an item is added to the cart. It is checked and
deducted only when payment completes. For every recipe ingredient:

```text
stock deduction = recipe quantity × menu-item quantity sold
```

Selling two Chicken Burgers from the example recipe consumes:

```text
Chicken: 150,000 × 2 = 300,000 mg
Bread:   1 × 2       = 2 pieces
Cheese:  1 × 2       = 2 pieces
```

The order, payment, accounting entries, inventory deductions, audit record, and initial
print jobs are saved in one transaction. If any required ingredient is insufficient,
the entire checkout is rejected and nothing is partially saved.

Negative stock is rejected by default. **Settings → Allow negative stock** can permit
negative balances for recipe deductions during sales, but this is not recommended for
normal operation. The setting does not allow manual removals or waste to create a
negative balance.

### Voided sales and inventory returns

Voiding a paid order returns exactly what the original sale consumed and creates
positive `RETURN` movements. cashierOS saves the original recipe usage with the order,
so editing the product recipe later does not change the quantities returned by a void.

For example, if a three-burger order consumed `450,000 mg` of chicken and `3` pieces of
bread, voiding that order returns those exact quantities and also creates the financial
refund.

## 14. Stock receiving and daily costs

The Purchases screen has been removed. Existing purchase records remain in the database,
financial ledger and exports.

Use **Inventory → Adjust stock → Manual in** to receive stock. Inventory quantities
remain in base units: `1 kg = 1,000,000 mg`. A product sold by kg should use a recipe
for one kg; for example, `1,000,000 mg` of fish per kg sold. A sale of `1.250 kg`
then deducts `1,250,000 mg` from inventory.

Enter the **Purchase cost per unit (IQD)** in the menu item editor. This is the cost
of one kg or one piece, matching **Sold by**. For example, purchase cost `4000` and
selling price `6000` per kg produce `2500 IQD` gross profit on `1.250 kg` before
expenses. The closing review lets you replace `4000` with today's cost.

Product profit uses this menu-item cost, not the inventory ingredient's purchase-cost
field or automatic batch/FIFO costing. Stock adjustments do not create an expense or
cash withdrawal. Use the financial ledger for money paid out; record stock purchases
as cash out rather than an operating expense to avoid subtracting both the cash payment
and the cost of goods from profit.

## 15. Reports & Accounting

The combined screen shows sales, service, order count, average order, product and
category sales, cost of goods, gross profit, net profit, gross margin and return on
recorded costs. Quantities are separated by kg and pieces.

- Gross profit = product sales − cost of goods sold.
- Net profit = gross profit + service income − recorded expenses.
- Gross margin = gross profit / product sales × 100.
- Return on recorded costs = net profit / (cost of goods + expenses) × 100.

The return metric measures the recorded costs for the selected period; it is not a
return on the total capital invested in the business. Zero denominators display a dash.
If any sale is missing a cost, overall profit and return display a dash. Old sales
without cost snapshots remain incomplete rather than being repriced at today's cost.
Voided orders are excluded from product sales and profit.

Under **Cash & expense ledger**:

- **Cash in:** Record money added to cash; this is not profit.
- **Cash out:** Record money removed from cash; this is not an operating expense.
- **Expense:** Record costs such as ice, transport, wages or rent. These reduce net profit.

Enter a positive whole IQD amount and a description. Entries are associated with the
signed-in user's open drawer, when present, so its expected cash includes them.
Without an open drawer, entries affect the business ledger only. Stock waste does not
automatically become a financial expense; record its value as an expense when needed.

## 16. Report ranges and exports

Use **Reports & Accounting** and select Today, Yesterday, Last 7 days, Last 30 days
All time, or Custom inclusive dates. The same date range applies to product profit and expenses.

Select **Export PDF** or **Export XLSX**. Exports include the profit and cost figures,
missing-cost indicators and historical purchase data. The order detail list is capped
at 1,000 rows; summary and product totals include every matching paid sale.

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
- `inventory.manage`: Manage inventory.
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
5. Receive stock with Inventory adjustments and record expenses, cash-in, and cash-out when they happen.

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

### I cannot see Reports & Accounting or another module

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
