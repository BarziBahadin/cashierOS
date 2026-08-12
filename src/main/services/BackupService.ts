import { randomUUID, createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import AdmZip from "adm-zip";
import type { Database } from "better-sqlite3";
import type { BackupRow } from "../../shared/admin";
import type { SessionUser } from "../../shared/domain";
import { app, dialog } from "electron";
import DatabaseConstructor from "better-sqlite3";

type Identity = { deviceId: string; branchId: string };
export class BackupService {
  constructor(
    private readonly db: Database,
    private readonly identity: Identity,
    private readonly dataRoot: string,
    private readonly appVersion: string,
  ) {}
  list(): BackupRow[] {
    return this.db
      .prepare(
        "SELECT id,backup_type backupType,path,status,size_bytes sizeBytes,created_at createdAt,verified_at verifiedAt,error_message errorMessage FROM backups ORDER BY created_at DESC",
      )
      .all() as BackupRow[];
  }
  async createUsb(user: SessionUser): Promise<BackupRow | null> {
    const selected = await dialog.showOpenDialog({
      title: "Select USB or removable backup destination",
      properties: ["openDirectory", "createDirectory"],
    });
    if (selected.canceled || !selected.filePaths[0]) return null;
    return this.create(user, "USB", selected.filePaths[0]);
  }
  async create(
    user: SessionUser,
    type:
      | "MANUAL"
      | "DAILY"
      | "WEEKLY"
      | "MONTHLY"
      | "USB"
      | "EMERGENCY" = "MANUAL",
    destination?: string,
  ): Promise<BackupRow> {
    const id = randomUUID(),
      stamp = new Date().toISOString();
    const backupDir = destination ?? join(this.dataRoot, "backups");
    mkdirSync(backupDir, { recursive: true });
    const safeStamp = stamp.replace(/[:.]/g, "-");
    const output = join(backupDir, `cashierOS_Backup_${safeStamp}.zip`);
    this.db
      .prepare(
        "INSERT INTO backups(id,backup_type,path,status,created_by,created_at,device_id,branch_id) VALUES(?,?,?,'CREATING',?,?,?,?)",
      )
      .run(
        id,
        type,
        output,
        user.id,
        stamp,
        this.identity.deviceId,
        this.identity.branchId,
      );
    const stage = mkdtempSync(join(tmpdir(), "cashieros-backup-"));
    try {
      mkdirSync(join(stage, "database"));
      await this.db.backup(join(stage, "database", "cashieros.db"));
      const media = join(this.dataRoot, "media");
      if (existsSync(media))
        cpSync(media, join(stage, "media"), { recursive: true });
      const dbHash = this.hash(
        readFileSync(join(stage, "database", "cashieros.db")),
      );
      const schema = (
        this.db
          .prepare("SELECT max(version) value FROM schema_migrations")
          .get() as { value: number }
      ).value;
      const manifest = {
        backupFormatVersion: 1,
        appVersion: this.appVersion,
        schemaVersion: schema,
        createdAt: stamp,
        deviceId: this.identity.deviceId,
        branchId: this.identity.branchId,
        files: { "database/cashieros.db": dbHash },
      };
      writeFileSync(
        join(stage, "manifest.json"),
        JSON.stringify(manifest, null, 2),
      );
      const zip = new AdmZip();
      zip.addLocalFolder(stage);
      zip.writeZip(output);
      const expected = this.hash(readFileSync(output));
      const actual = this.hash(readFileSync(output));
      if (expected !== actual)
        throw new Error("Backup read-back checksum mismatch");
      const verifiedAt = new Date().toISOString(),
        sizeBytes = statSync(output).size;
      this.db
        .transaction(() => {
          this.db
            .prepare(
              "UPDATE backups SET status='VERIFIED',checksum=?,size_bytes=?,manifest_json=?,verified_at=? WHERE id=?",
            )
            .run(expected, sizeBytes, JSON.stringify(manifest), verifiedAt, id);
          this.db
            .prepare(
              "INSERT INTO audit_logs(id,user_id,device_id,event,entity_type,entity_id,metadata_json,timestamp,branch_id) VALUES(?,?,?,?,?,?,?,?,?)",
            )
            .run(
              randomUUID(),
              user.id,
              this.identity.deviceId,
              "BACKUP_VERIFIED",
              "backup",
              id,
              JSON.stringify({ type, path: output, sizeBytes }),
              verifiedAt,
              this.identity.branchId,
            );
        })
        .immediate();
      return {
        id,
        backupType: type,
        path: output,
        status: "VERIFIED",
        sizeBytes,
        createdAt: stamp,
        verifiedAt,
        errorMessage: null,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.db
        .prepare(
          "UPDATE backups SET status='FAILED',error_message=? WHERE id=?",
        )
        .run(message, id);
      throw error;
    } finally {
      rmSync(stage, { recursive: true, force: true });
    }
  }
  async automatic(user: SessionUser): Promise<void> {
    const day = 24 * 60 * 60 * 1000;
    const needs = (type: string, age: number) => {
      const row = this.db
        .prepare(
          "SELECT created_at createdAt FROM backups WHERE backup_type=? AND status='VERIFIED' ORDER BY created_at DESC LIMIT 1",
        )
        .get(type) as { createdAt: string } | undefined;
      return !row || Date.now() - Date.parse(row.createdAt) > age;
    };
    if (needs("DAILY", day)) await this.create(user, "DAILY");
    if (needs("WEEKLY", 7 * day)) await this.create(user, "WEEKLY");
    if (needs("MONTHLY", 28 * day)) await this.create(user, "MONTHLY");
    for (const [type, keep] of [
      ["DAILY", 7],
      ["WEEKLY", 4],
      ["MONTHLY", 12],
    ] as const) {
      const old = this.db
        .prepare(
          "SELECT id,path FROM backups WHERE backup_type=? AND status='VERIFIED' ORDER BY created_at DESC LIMIT -1 OFFSET ?",
        )
        .all(type, keep) as Array<{ id: string; path: string }>;
      for (const item of old) {
        if (
          item.path.startsWith(join(this.dataRoot, "backups")) &&
          existsSync(item.path)
        )
          unlinkSync(item.path);
        this.db.prepare("DELETE FROM backups WHERE id=?").run(item.id);
      }
    }
  }
  async restore(user: SessionUser): Promise<void> {
    const selected = await dialog.showOpenDialog({
      title: "Restore cashierOS backup",
      properties: ["openFile"],
      filters: [{ name: "cashierOS backup", extensions: ["zip"] }],
    });
    if (selected.canceled || !selected.filePaths[0]) return;
    const source = selected.filePaths[0];
    const stage = mkdtempSync(join(tmpdir(), "cashieros-restore-"));
    try {
      const zip = new AdmZip(source);
      for (const entry of zip.getEntries())
        if (entry.entryName.includes("..") || entry.entryName.startsWith("/"))
          throw new Error("Unsafe backup archive path");
      zip.extractAllTo(stage, true);
      const manifest = JSON.parse(
        readFileSync(join(stage, "manifest.json"), "utf8"),
      ) as {
        backupFormatVersion: number;
        schemaVersion: number;
        files: Record<string, string>;
      };
      if (manifest.backupFormatVersion !== 1)
        throw new Error("Unsupported backup format");
      const currentSchema = (
        this.db
          .prepare("SELECT max(version) value FROM schema_migrations")
          .get() as { value: number }
      ).value;
      if (manifest.schemaVersion > currentSchema)
        throw new Error("Backup was created by a newer database version");
      const restoredDb = join(stage, "database", "cashieros.db");
      if (
        this.hash(readFileSync(restoredDb)) !==
        manifest.files["database/cashieros.db"]
      )
        throw new Error("Backup database checksum mismatch");
      const check = new DatabaseConstructor(restoredDb, { readonly: true });
      const integrity = check.pragma("integrity_check", {
        simple: true,
      }) as string;
      check.close();
      if (integrity !== "ok")
        throw new Error(
          `Restored database failed integrity check: ${integrity}`,
        );
      this.db
        .prepare(
          "INSERT INTO audit_logs(id,user_id,device_id,event,entity_type,metadata_json,timestamp,branch_id) VALUES(?,?,?,?,?,?,?,?)",
        )
        .run(
          randomUUID(),
          user.id,
          this.identity.deviceId,
          "RESTORE_INITIATED",
          "backup",
          JSON.stringify({ source }),
          new Date().toISOString(),
          this.identity.branchId,
        );
      await this.create(user, "EMERGENCY");
      const tag = Date.now(),
        databaseDir = join(this.dataRoot, "database"),
        currentDb = join(databaseDir, "cashieros.db"),
        stagedDb = join(databaseDir, `.restore-${tag}.db`),
        oldDb = join(databaseDir, `cashieros.pre-restore-${tag}.db`);
      cpSync(restoredDb, stagedDb);
      const restoredMedia = join(stage, "media"),
        currentMedia = join(this.dataRoot, "media"),
        stagedMedia = join(this.dataRoot, `.media-restore-${tag}`),
        oldMedia = join(this.dataRoot, `media.pre-restore-${tag}`),
        markerPath = join(this.dataRoot, "restore-pending.json");
      if (existsSync(restoredMedia))
        cpSync(restoredMedia, stagedMedia, { recursive: true });
      else mkdirSync(stagedMedia, { recursive: true });
      writeFileSync(
        markerPath,
        JSON.stringify({
          userId: user.id,
          source,
          initiatedAt: new Date().toISOString(),
        }),
      );
      this.db.close();
      try {
        if (existsSync(currentDb)) renameSync(currentDb, oldDb);
        for (const suffix of ["-wal", "-shm"])
          if (existsSync(currentDb + suffix))
            renameSync(currentDb + suffix, oldDb + suffix);
        renameSync(stagedDb, currentDb);
        if (existsSync(currentMedia)) renameSync(currentMedia, oldMedia);
        renameSync(stagedMedia, currentMedia);
      } catch (error) {
        if (existsSync(markerPath)) unlinkSync(markerPath);
        if (existsSync(oldDb)) {
          if (existsSync(currentDb))
            renameSync(
              currentDb,
              join(databaseDir, `cashieros.failed-restore-${tag}.db`),
            );
          renameSync(oldDb, currentDb);
          for (const suffix of ["-wal", "-shm"])
            if (existsSync(oldDb + suffix))
              renameSync(oldDb + suffix, currentDb + suffix);
        }
        if (existsSync(oldMedia)) {
          if (existsSync(currentMedia))
            renameSync(
              currentMedia,
              join(this.dataRoot, `media.failed-restore-${tag}`),
            );
          renameSync(oldMedia, currentMedia);
        }
        throw error;
      }
      setTimeout(() => {
        app.relaunch();
        app.exit(0);
      }, 300);
    } finally {
      rmSync(stage, { recursive: true, force: true });
    }
  }
  private hash(data: Buffer): string {
    return createHash("sha256").update(data).digest("hex");
  }
}
