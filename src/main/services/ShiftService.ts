import { randomUUID } from "node:crypto";
import type { Database } from "better-sqlite3";
import { assertMoney } from "../../shared/calculations";
import type { SessionUser } from "../../shared/domain";

export class ShiftService {
  constructor(
    private readonly db: Database,
    private readonly identity: { deviceId: string; branchId: string },
  ) {}
  current(
    user: SessionUser,
  ): { id: string; openingCash: number; openedAt: string } | null {
    return (
      (this.db
        .prepare(
          "SELECT id,opening_cash openingCash,opened_at openedAt FROM cashier_shifts WHERE cashier_id=? AND status='OPEN'",
        )
        .get(user.id) as
        { id: string; openingCash: number; openedAt: string } | undefined) ??
      null
    );
  }
  open(
    user: SessionUser,
    openingCash: number,
  ): { id: string; openingCash: number; openedAt: string } {
    assertMoney(openingCash, "opening cash");
    const existing = this.current(user);
    if (existing) return existing;
    const result = {
      id: randomUUID(),
      openingCash,
      openedAt: new Date().toISOString(),
    };
    this.db
      .transaction(() => {
        this.db
          .prepare(
            "INSERT INTO cashier_shifts(id,cashier_id,status,opened_at,opening_cash,device_id,branch_id) VALUES(?,?,'OPEN',?,?,?,?)",
          )
          .run(
            result.id,
            user.id,
            result.openedAt,
            openingCash,
            this.identity.deviceId,
            this.identity.branchId,
          );
        this.db
          .prepare(
            "INSERT INTO audit_logs(id,user_id,device_id,event,entity_type,entity_id,new_value_json,metadata_json,timestamp,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?)",
          )
          .run(
            randomUUID(),
            user.id,
            this.identity.deviceId,
            "SHIFT_OPENED",
            "shift",
            result.id,
            JSON.stringify({ openingCash }),
            "{}",
            result.openedAt,
            this.identity.branchId,
          );
      })
      .immediate();
    return result;
  }
}
