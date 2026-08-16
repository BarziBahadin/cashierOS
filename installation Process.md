Here is the recommended installation process for the cashier POS Windows computer.

## Part 1: Prepare the installer and restaurant data

### 1. Create a backup from your current Mac

On the current cashierOS system:

1. Sign in as an administrator.
2. Open **Backup & Restore**.
3. Connect a USB drive.
4. Select **Backup to USB**.
5. Choose the USB drive.
6. Wait until the backup status shows **Verified**.

This backup contains:

- Menu items and categories
- Product photos
- Users and passwords
- Inventory and recipes
- Purchases and accounting
- Restaurant settings
- Historical orders

### 2. Build the Windows installer

On a Windows development/build computer:

1. Install Node.js LTS.
2. Copy or clone the cashierOS project.
3. Open PowerShell inside the project folder.
4. Run:

```powershell
npm ci
npm test
npm run package:win
```

The installer will appear at:

```text
dist\cashierOS-0.1.0-setup.exe
```

Copy this installer to the USB drive alongside the cashierOS backup.

You only need the `.exe` installer on the cashier computer. The cashier computer does not need Node.js or the source code.

## Part 2: Prepare the Windows cashier computer

Before installation:

1. Install all important Windows updates.
2. Set the correct date, time, and timezone.
3. Use a dedicated Windows account for the restaurant.
4. Connect the computer to a UPS if possible.
5. Disable automatic sleep during working hours.
6. Connect it to the restaurant network.
7. Install all receipt-printer drivers.
8. Print a Windows test page from each printer.

For a network printer, assign it a fixed IP address.

## Part 3: Install cashierOS

1. Copy `cashierOS-0.1.0-setup.exe` from the USB drive onto the POS computer.
2. Double-click the installer.
3. If Windows SmartScreen appears, verify that this is your installer before continuing. An unsigned development installer may show **Unknown publisher**.
4. Choose installation for the current Windows user unless every Windows account needs the program.
5. Keep the default installation folder unless you have a reason to change it.
6. Complete the installation.
7. Leave **Run cashierOS** selected.
8. Finish the installer.

The installer should create:

- A cashierOS desktop shortcut
- A cashierOS Start Menu shortcut
- An uninstall entry under Windows **Installed apps**

## Part 4: Restore the existing restaurant

A new installation initially has an empty database.

### 1. Complete temporary setup

On the first launch:

1. Enter the restaurant name.
2. Create a temporary administrator username and password.
3. Complete setup.
4. Sign in using that temporary administrator.

This temporary account is only needed to access the restore function.

### 2. Restore the Mac backup

1. Connect the USB drive containing the verified backup.
2. Open **Backup & Restore**.
3. Select **Restore backup**.
4. Choose the backup ZIP from the USB drive.
5. Enter the temporary administrator password when requested.
6. Confirm the restore.
7. Allow cashierOS to restart.

The restored database replaces the temporary setup.

### 3. Sign in with the original account

After restoration, use the administrator username and password from the original Mac system. The temporary Windows administrator will no longer exist because the restored database replaces it.

## Part 5: Check the restored data

Verify these sections:

1. **Menu:** Categories, products, prices, and Sorani names.
2. **POS:** Product photos display correctly.
3. **Inventory:** Balances and ingredients are present.
4. **Recipes:** Products are connected to ingredients.
5. **Purchases:** Previous purchase history exists.
6. **Users:** Administrators and cashiers are present.
7. **Settings:** Restaurant name, service charge, and currency are correct.
8. **Backup & Restore:** The restored backup appears valid.

Do not start real sales until these checks are complete.

## Part 6: Configure the printers

### Windows printer

For each installed Windows printer:

1. Open **Printers** in cashierOS.
2. Select **Printer**.
3. Choose the destination:
   - `CASHIER`
   - `KITCHEN`
   - `CAFE`
4. Choose `WINDOWS`.
5. Enter a friendly name.
6. Enter the exact Windows printer name.
7. Save it.
8. Select **Test print**.

The printer name must match Windows exactly.

### Network printer

For an ESC/POS network printer:

1. Select the destination.
2. Choose `TCP`.
3. Enter the printer’s fixed IP address.
4. Use port `9100`.
5. Save it.
6. Select **Test print**.

Make sure Windows Firewall and the restaurant network allow access to the printer.

## Part 7: Perform a complete test sale

Before opening the restaurant:

1. Open a cashier shift with `0 IQD`.
2. Add a low-priced test item.
3. Select **Sell**.
4. Confirm the receipt preview appears.
5. Confirm the cashier receipt prints.
6. Confirm the kitchen or café ticket prints.
7. Check the order under **Orders**.
8. Check that recipe inventory was deducted.
9. Void the test order if appropriate.
10. Confirm the inventory is returned.
11. Close the shift and check the expected cash.

## Part 8: Daily Windows POS setup

Recommended Windows settings:

- Automatically start cashierOS after login if desired.
- Disable sleep during restaurant hours.
- Keep the screen on while the POS is operating.
- Use a stable wired network connection for network printers.
- Do not let staff use the POS computer for unrelated software.
- Create verified backups regularly.
- Keep one backup on a separate USB drive.
- Do not unplug or shut down the computer during a sale.

## Updating cashierOS later

When you receive a newer installer:

1. Create a verified backup first.
2. Close cashierOS.
3. Run the newer installer.
4. Install it over the existing version.
5. Start cashierOS.
6. Verify the menu, database, photos, and printers.
7. Perform a test sale.

Do not uninstall the old version before updating unless necessary. Running the newer installer over it is safer because the application data remains under:

```text
%APPDATA%\cashierOS\
```
