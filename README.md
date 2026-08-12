# cashierOS

Offline-first restaurant POS and management desktop application.

## Development

```bash
npm install
npm run dev
```

On first run, create the restaurant and first Admin account. No default password is
shipped. Admin navigation includes Dashboard, POS, Orders, Menu, Inventory, Purchases,
Accounting, Reports, Shifts, Users, Printers, Logs, Backup/Restore, and Settings.

## Verification

```bash
npm test
npm run typecheck
npm run build
```

`npm test` rebuilds SQLite for the host Node runtime. `npm run build` finishes by
rebuilding it for Electron so the resulting desktop application remains launch-ready.

## Windows installer

Run on a Windows build machine:

```bash
npm run package:win
```

The NSIS installer is written under `dist/`. Production releases should be Authenticode
signed; configure the certificate through electron-builder's standard environment
variables in the Windows release pipeline.

Technical behavior and recovery procedures are documented in [docs/SYSTEM.md](docs/SYSTEM.md).

For complete setup and operating instructions, see [HOW_TO_USE.md](HOW_TO_USE.md).
# cashierOS
