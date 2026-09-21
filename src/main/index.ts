import { app, BrowserWindow, session, protocol, net } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { AppDatabase } from "./database/Database";
import {
  SqliteMenuRepository,
  SqliteUserRepository,
} from "./repositories/SqliteRepositories";
import { AuthService } from "./services/AuthService";
import { OrderService } from "./services/OrderService";
import { ShiftService } from "./services/ShiftService";
import { registerIpc } from "./ipc/registerIpc";
import { AdminService } from "./services/AdminService";
import { ReportExportService } from "./services/ReportExportService";
import { BackupService } from "./services/BackupService";
import { MediaService } from "./services/MediaService";
import { PrinterWorker } from "./services/PrinterWorker";
import { PrintQueueService } from "./services/PrintQueueService";

let database: AppDatabase | undefined;
let printerWorker: PrinterWorker | undefined;
let backupTimer: NodeJS.Timeout | undefined;
let lifecycleLogger: ((event: string, metadata?: unknown) => void) | undefined;
protocol.registerSchemesAsPrivileged([
  {
    scheme: "cashier-media",
    privileges: { secure: true, supportFetchAPI: true, standard: true },
  },
]);
function createWindow(): void {
  const logoPath = app.isPackaged
    ? join(process.resourcesPath, "logo.png")
    : join(process.cwd(), "image-round.png");
  const preloadPath = join(__dirname, "../preload/index.js");
  console.log(`[cashierOS] Loading preload: ${preloadPath}`);
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: "#edf6ff",
    icon: logoPath,
    webPreferences: {
      preload: preloadPath,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  window.webContents.on("preload-error", (_event, path, error) => {
    console.error(`[cashierOS] PRELOAD ERROR at ${path}`);
    console.error(error.stack ?? error.message);
  });
  window.webContents.on(
    "did-fail-load",
    (_event, code, description, url) => {
      console.error(
        `[cashierOS] RENDERER LOAD ERROR ${code}: ${description} (${url})`,
      );
    },
  );
  window.webContents.on("render-process-gone", (_event, details) => {
    console.error("[cashierOS] RENDERER PROCESS EXITED", details);
  });
  window.once("ready-to-show", () => window.show());
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-attach-webview", (event) =>
    event.preventDefault(),
  );
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  const rendererLoad = process.env.ELECTRON_RENDERER_URL
    ? window.loadURL(process.env.ELECTRON_RENDERER_URL)
    : window.loadFile(join(__dirname, "../renderer/index.html"));
  void rendererLoad.catch((error) => {
    console.error("[cashierOS] Could not load renderer", error);
  });
}

void app.whenReady().then(() => {
  console.log(
    `[cashierOS] Electron ${process.versions.electron} ready; userData=${app.getPath("userData")}`,
  );
  const logoPath = app.isPackaged
    ? join(process.resourcesPath, "logo.png")
    : join(process.cwd(), "image-round.png");
  if (process.platform === "darwin") app.dock?.setIcon(logoPath);
  const mediaRoot = join(app.getPath("userData"), "media", "products");
  protocol.handle("cashier-media", (request) => {
    const id =
      new URL(request.url).pathname.split("/").filter(Boolean).pop() ?? "";
    if (!/^[0-9a-f-]{36}$/i.test(id))
      return new Response("Not found", { status: 404 });
    return net.fetch(pathToFileURL(join(mediaRoot, `${id}.webp`)).toString());
  });
  const development = Boolean(process.env.ELECTRON_RENDERER_URL);
  const contentSecurityPolicy = development
    ? "default-src 'self'; img-src 'self' data: cashier-media:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' ws://localhost:*"
    : "default-src 'self'; img-src 'self' data: cashier-media:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'";
  session.defaultSession.webRequest.onHeadersReceived((details, callback) =>
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        "Content-Security-Policy": [contentSecurityPolicy],
      },
    }),
  );
  session.defaultSession.setPermissionRequestHandler(
    (_contents, _permission, callback) => callback(false),
  );
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.on("will-download", (event) => event.preventDefault());
  database = new AppDatabase(
    join(app.getPath("userData"), "database", "cashieros.db"),
  );
  const identity = database.identity();
  const restoreMarker = join(app.getPath("userData"), "restore-pending.json");
  if (existsSync(restoreMarker)) {
    try {
      const marker = JSON.parse(readFileSync(restoreMarker, "utf8")) as {
        userId?: string;
        source: string;
        initiatedAt: string;
      };
      const actor =
        marker.userId &&
        database.connection
          .prepare("SELECT id FROM users WHERE id=?")
          .get(marker.userId)
          ? marker.userId
          : null;
      database.connection
        .prepare(
          "INSERT INTO audit_logs(id,user_id,device_id,event,entity_type,metadata_json,timestamp,branch_id) VALUES(?,?,?,?,?,?,?,?)",
        )
        .run(
          randomUUID(),
          actor,
          identity.deviceId,
          "RESTORE_COMPLETED",
          "backup",
          JSON.stringify(marker),
          new Date().toISOString(),
          identity.branchId,
        );
      unlinkSync(restoreMarker);
    } catch (error) {
      console.error("Could not finalize restore audit", error);
    }
  }
  lifecycleLogger = (event, metadata = {}) => {
    if (!database?.connection.open) return;
    database.connection
      .prepare(
        "INSERT INTO system_logs(id,device_id,event_type,module,action,metadata_json,timestamp) VALUES(?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        identity.deviceId,
        event,
        "SYSTEM",
        event.toLowerCase(),
        JSON.stringify(metadata),
        new Date().toISOString(),
      );
  };
  lifecycleLogger("APPLICATION_STARTED");
  const users = new SqliteUserRepository(database.connection, identity);
  const menu = new SqliteMenuRepository(database.connection, identity);
  const auth = new AuthService(database.connection, users, identity);
  const orders = new OrderService(database.connection, menu, identity);
  const shifts = new ShiftService(database.connection, identity);
  const admin = new AdminService(database.connection, identity);
  const exports = new ReportExportService();
  const backups = new BackupService(
    database.connection,
    identity,
    app.getPath("userData"),
    app.getVersion(),
  );
  const media = new MediaService(
    database.connection,
    join(app.getPath("userData"), "media"),
  );
  printerWorker = new PrinterWorker(
    database.connection,
    new PrintQueueService(database.connection),
  );
  registerIpc({
    auth,
    orders,
    shifts,
    menu,
    admin,
    exports,
    backups,
    media,
    printerWorker,
  });
  printerWorker.start();
  const runAutomaticBackup = () => {
    const row = database!.connection
      .prepare(
        "SELECT u.id,u.username,u.display_name displayName,r.name role FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name='ADMIN' AND u.active=1 ORDER BY u.created_at LIMIT 1",
      )
      .get() as
      | { id: string; username: string; displayName: string; role: "ADMIN" }
      | undefined;
    if (row)
      void backups
        .automatic({ ...row, permissions: [] })
        .catch((error) => console.error("Automatic backup failed", error));
  };
  runAutomaticBackup();
  backupTimer = setInterval(runAutomaticBackup, 6 * 60 * 60 * 1000);
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch((error) => {
  console.error("[cashierOS] FATAL STARTUP ERROR");
  console.error(error instanceof Error ? error.stack : error);
  app.exit(1);
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("before-quit", () => {
  lifecycleLogger?.("APPLICATION_CLOSED");
  printerWorker?.stop();
  if (backupTimer) clearInterval(backupTimer);
  database?.close();
});
process.on("uncaughtException", (error) => {
  lifecycleLogger?.("APPLICATION_CRASHED", {
    message: error.message,
    stack: error.stack,
  });
  console.error(error);
  app.exit(1);
});
process.on("unhandledRejection", (reason) => {
  lifecycleLogger?.("UNHANDLED_REJECTION", {
    message: reason instanceof Error ? reason.message : String(reason),
  });
  console.error(reason);
});
