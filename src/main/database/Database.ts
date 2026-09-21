import DatabaseConstructor, {
  type Database as SqliteDatabase,
} from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { initialMigration } from "./migrations/001_initial";
import { orderUsageMigration } from "./migrations/002_order_usage";
import { soraniProductNamesMigration } from "./migrations/003_sorani_product_names";
import { soraniEntityNamesMigration } from "./migrations/004_sorani_entity_names";

import { weightedCostsMigration } from "./migrations/005_weighted_costs";

export class AppDatabase {
  readonly connection: SqliteDatabase;

  constructor(path: string) {
    mkdirSync(dirname(path), { recursive: true });
    this.connection = new DatabaseConstructor(path);
    this.connection.pragma("foreign_keys = ON");
    this.connection.pragma("journal_mode = WAL");
    this.connection.pragma("synchronous = FULL");
    this.connection.pragma("busy_timeout = 5000");
    this.migrate();
  }

  private migrate(): void {
    this.connection.exec(
      `CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)`,
    );
    const migrations = [
      initialMigration,
      orderUsageMigration,
      soraniProductNamesMigration,
      soraniEntityNamesMigration,
      weightedCostsMigration,
    ];
    const apply = this.connection.transaction(() => {
      for (const migration of migrations) {
        const checksum = createHash("sha256")
          .update(migration.sql)
          .digest("hex");
        const row = this.connection
          .prepare("SELECT checksum FROM schema_migrations WHERE version = ?")
          .get(migration.version) as { checksum: string } | undefined;
        if (row) {
          if (row.checksum !== checksum)
            throw new Error(`Migration ${migration.version} checksum mismatch`);
          continue;
        }
        this.connection.exec(migration.sql);
        this.connection
          .prepare(
            "INSERT INTO schema_migrations(version,name,checksum,applied_at) VALUES(?,?,?,?)",
          )
          .run(
            migration.version,
            migration.name,
            checksum,
            new Date().toISOString(),
          );
      }
    });
    apply();
    this.seedFoundation();
  }

  private seedFoundation(): void {
    const now = new Date().toISOString();
    const branch = this.connection
      .prepare("SELECT id FROM branches LIMIT 1")
      .get() as { id: string } | undefined;
    const branchId = branch?.id ?? randomUUID();
    const device = this.connection
      .prepare("SELECT id FROM devices LIMIT 1")
      .get() as { id: string } | undefined;
    const deviceId = device?.id ?? randomUUID();
    const permissions = [
      "pos.use",
      "orders.read",
      "orders.reprint",
      "shifts.use",
      "menu.manage",
      "inventory.manage",
      "accounting.manage",
      "reports.read",
      "users.manage",
      "printers.manage",
      "logs.read",
      "audit.read",
      "backup.manage",
      "settings.manage",
      "orders.void",
    ];
    const seed = this.connection.transaction(() => {
      if (!branch)
        this.connection
          .prepare(
            "INSERT INTO branches(id,name,created_at,updated_at) VALUES(?,?,?,?)",
          )
          .run(branchId, "Main Branch", now, now);
      if (!device)
        this.connection
          .prepare(
            "INSERT INTO devices(id,branch_id,name,created_at,updated_at) VALUES(?,?,?,?,?)",
          )
          .run(deviceId, branchId, "Primary POS", now, now);
      for (const name of ["ADMIN", "CASHIER"])
        this.connection
          .prepare(
            "INSERT OR IGNORE INTO roles(id,name,created_at,updated_at) VALUES(?,?,?,?)",
          )
          .run(randomUUID(), name, now, now);
      for (const code of permissions)
        this.connection
          .prepare(
            "INSERT OR IGNORE INTO permissions(id,code,description) VALUES(?,?,?)",
          )
          .run(randomUUID(), code, code);
      const admin = this.connection
        .prepare("SELECT id FROM roles WHERE name='ADMIN'")
        .get() as { id: string };
      const cashier = this.connection
        .prepare("SELECT id FROM roles WHERE name='CASHIER'")
        .get() as { id: string };
      this.connection
        .prepare(
          "INSERT OR IGNORE INTO role_permissions(role_id,permission_id) SELECT ?,id FROM permissions",
        )
        .run(admin.id);
      this.connection
        .prepare(
          "INSERT OR IGNORE INTO role_permissions(role_id,permission_id) SELECT ?,id FROM permissions WHERE code IN ('pos.use','orders.read','orders.reprint','shifts.use')",
        )
        .run(cashier.id);
      const defaults: [string, unknown][] = [
        ["restaurant.name", "cashierOS Restaurant"],
        ["currency", "IQD"],
        ["service", { enabled: true, basisPoints: 1000 }],
        ["inventory.allowNegative", false],
      ];
      for (const [key, value] of defaults)
        this.connection
          .prepare(
            "INSERT OR IGNORE INTO settings(key,value_json,updated_at) VALUES(?,?,?)",
          )
          .run(key, JSON.stringify(value), now);
    });
    seed();
  }

  identity(): { deviceId: string; branchId: string } {
    return this.connection
      .prepare(
        "SELECT d.id deviceId, d.branch_id branchId FROM devices d LIMIT 1",
      )
      .get() as { deviceId: string; branchId: string };
  }

  close(): void {
    if (this.connection.open) this.connection.close();
  }
}
