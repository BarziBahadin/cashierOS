import type { Database } from "better-sqlite3";

export const MAX_PRINT_ATTEMPTS = 8;
export function retryDelayMs(attempt: number): number {
  return Math.min(5 * 60_000, 1_000 * 2 ** Math.max(0, attempt - 1));
}

export class PrintQueueService {
  constructor(private readonly db: Database) {}
  claim(
    now = new Date(),
  ): { id: string; payloadJson: string; printerType: string } | null {
    const iso = now.toISOString();
    const lease = new Date(now.getTime() + 30_000).toISOString();
    return this.db
      .transaction(() => {
        this.db
          .prepare(
            "UPDATE print_jobs SET status='FAILED',error_message='Worker lease expired',lease_expires_at=NULL WHERE status='PRINTING' AND lease_expires_at<?",
          )
          .run(iso);
        const job = this.db
          .prepare(
            "SELECT id,payload_json payloadJson,printer_type printerType FROM print_jobs WHERE status IN ('PENDING','FAILED') AND attempt_count<? AND next_attempt_at<=? ORDER BY created_at LIMIT 1",
          )
          .get(MAX_PRINT_ATTEMPTS, iso) as
          { id: string; payloadJson: string; printerType: string } | undefined;
        if (!job) return null;
        const changed = this.db
          .prepare(
            "UPDATE print_jobs SET status='PRINTING',attempt_count=attempt_count+1,last_attempt_at=?,lease_expires_at=?,error_message=NULL WHERE id=? AND status IN ('PENDING','FAILED')",
          )
          .run(iso, lease, job.id);
        return changed.changes === 1 ? job : null;
      })
      .immediate();
  }
  printed(id: string, now = new Date()): void {
    this.db
      .prepare(
        "UPDATE print_jobs SET status='PRINTED',printed_at=?,lease_expires_at=NULL,error_message=NULL WHERE id=? AND status='PRINTING'",
      )
      .run(now.toISOString(), id);
  }
  failed(id: string, error: unknown, now = new Date()): void {
    const row = this.db
      .prepare("SELECT attempt_count attempt FROM print_jobs WHERE id=?")
      .get(id) as { attempt: number } | undefined;
    if (!row) return;
    const next = new Date(
      now.getTime() + retryDelayMs(row.attempt),
    ).toISOString();
    const message = error instanceof Error ? error.message : String(error);
    this.db
      .prepare(
        "UPDATE print_jobs SET status='FAILED',error_message=?,next_attempt_at=?,lease_expires_at=NULL WHERE id=? AND status='PRINTING'",
      )
      .run(message.slice(0, 500), next, id);
  }
}
