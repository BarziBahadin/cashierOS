import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash, randomUUID } from "node:crypto";
import AdmZip from "adm-zip";
import { AppDatabase } from "../src/main/database/Database";
import { BackupService } from "../src/main/services/BackupService";
import type { SessionUser } from "../src/shared/domain";

describe("verified backup package", () => {
  let folder: string, appDb: AppDatabase, user: SessionUser;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cashieros-backup-"));
    appDb = new AppDatabase(join(folder, "database", "cashieros.db"));
    const db = appDb.connection,
      identity = appDb.identity(),
      stamp = new Date().toISOString(),
      role = db.prepare("SELECT id FROM roles WHERE name='ADMIN'").get() as {
        id: string;
      },
      userId = randomUUID();
    user = {
      id: userId,
      username: "admin",
      displayName: "Admin",
      role: "ADMIN",
      permissions: [],
    };
    db.prepare(
      "INSERT INTO users(id,role_id,username,display_name,password_hash,created_at,updated_at,device_id,branch_id) VALUES(?,?,?,?,?,?,?,?,?)",
    ).run(
      userId,
      role.id,
      "admin",
      "Admin",
      "hash",
      stamp,
      stamp,
      identity.deviceId,
      identity.branchId,
    );
  });
  afterEach(() => {
    appDb.close();
    rmSync(folder, { recursive: true, force: true });
  });
  it("contains a checksummed SQLite snapshot and verified history record", async () => {
    const service = new BackupService(
        appDb.connection,
        appDb.identity(),
        folder,
        "0.1.0-test",
      ),
      record = await service.create(user);
    expect(record.status).toBe("VERIFIED");
    expect(existsSync(record.path)).toBe(true);
    const zip = new AdmZip(record.path),
      manifest = JSON.parse(zip.readAsText("manifest.json")) as {
        schemaVersion: number;
        files: Record<string, string>;
      },
      database = zip.readFile("database/cashieros.db");
    expect(database).not.toBeNull();
    expect(createHash("sha256").update(database!).digest("hex")).toBe(
      manifest.files["database/cashieros.db"],
    );
    expect(manifest.schemaVersion).toBe(4);
    expect(service.list()[0]!.status).toBe("VERIFIED");
    expect(
      (
        appDb.connection
          .prepare(
            "SELECT count(*) count FROM audit_logs WHERE event='BACKUP_VERIFIED'",
          )
          .get() as { count: number }
      ).count,
    ).toBe(1);
  });
});
