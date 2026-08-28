import { randomBytes, randomUUID } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import type { Database } from "better-sqlite3";
import type { BootstrapState, SessionUser } from "../../shared/domain";
import type { UserRepository } from "../repositories/contracts";

interface Session {
  user: SessionUser;
  expiresAt: number;
}

export class AuthService {
  private readonly sessions = new Map<string, Session>();
  constructor(
    private readonly db: Database,
    private readonly users: UserRepository,
    private readonly identity: { deviceId: string; branchId: string },
  ) {}

  bootstrap(): BootstrapState {
    const value = this.db
      .prepare("SELECT value_json FROM settings WHERE key='restaurant.name'")
      .get() as { value_json: string };
    const currency = this.db
      .prepare("SELECT value_json FROM settings WHERE key='currency'")
      .get() as { value_json: string };
    return {
      setupRequired: this.users.count() === 0,
      restaurantName: JSON.parse(value.value_json) as string,
      currency: JSON.parse(currency.value_json) as string,
    };
  }
  async setup(input: {
    restaurantName: string;
    currency: "IQD";
    username: string;
    displayName: string;
    password: string;
    serviceBasisPoints: number;
  }): Promise<void> {
    if (this.users.count() !== 0)
      throw new Error("Initial setup is already complete");
    const passwordHash = await hash(input.password, {
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const now = new Date().toISOString();
    this.db
      .transaction(() => {
        const userId = this.users.createFirstAdmin({
          username: input.username,
          displayName: input.displayName,
          passwordHash,
        });
        this.db
          .prepare(
            "UPDATE settings SET value_json=?,updated_at=?,updated_by=?,version=version+1 WHERE key='restaurant.name'",
          )
          .run(JSON.stringify(input.restaurantName), now, userId);
        this.db
          .prepare(
            "UPDATE settings SET value_json=?,updated_at=?,updated_by=?,version=version+1 WHERE key='service'",
          )
          .run(
            JSON.stringify({
              enabled: input.serviceBasisPoints > 0,
              basisPoints: input.serviceBasisPoints,
            }),
            now,
            userId,
          );
        this.db
          .prepare(
            "UPDATE settings SET value_json=?,updated_at=?,updated_by=?,version=version+1 WHERE key='currency'",
          )
          .run(JSON.stringify(input.currency), now, userId);
        this.audit(userId, null, "INITIAL_SETUP_COMPLETED", "settings", null, {
          restaurantName: input.restaurantName,
          currency: input.currency,
          serviceBasisPoints: input.serviceBasisPoints,
        });
      })
      .immediate();
  }
  async login(
    username: string,
    secret: string,
  ): Promise<{ token: string; user: SessionUser }> {
    const record = this.users.findForLogin(username);
    const now = Date.now();
    if (
      !record ||
      !record.active ||
      (record.lockedUntil && Date.parse(record.lockedUntil) > now)
    ) {
      this.system(null, null, "FAILED_LOGIN", "AUTH", "login", { username });
      throw new Error("Invalid credentials");
    }
    const matches =
      (record.passwordHash
        ? await verify(record.passwordHash, secret)
        : false) ||
      (record.pinHash ? await verify(record.pinHash, secret) : false);
    if (!matches) {
      const failed =
        (
          this.db
            .prepare("SELECT failed_login_count count FROM users WHERE id=?")
            .get(record.id) as { count: number }
        ).count + 1;
      this.users.recordLoginFailure(
        record.id,
        failed >= 5 ? new Date(now + 5 * 60_000).toISOString() : null,
      );
      this.system(null, record.id, "FAILED_LOGIN", "AUTH", "login", {});
      throw new Error("Invalid credentials");
    }
    this.users.recordLoginSuccess(record.id);
    const user: SessionUser = {
      id: record.id,
      username: record.username,
      displayName: record.displayName,
      role: record.role,
      permissions: record.permissions,
    };
    const token = randomBytes(32).toString("base64url");
    this.sessions.set(token, { user, expiresAt: now + 12 * 60 * 60_000 });
    this.system(token, user.id, "LOGIN_SUCCESS", "AUTH", "login", {});
    return { token, user };
  }
  require(token: string, permission?: string): SessionUser {
    const session = this.sessions.get(token);
    if (!session || session.expiresAt < Date.now()) {
      if (session) this.sessions.delete(token);
      throw new Error("Session expired");
    }
    if (permission && !session.user.permissions.includes(permission))
      throw new Error("Permission denied");
    session.expiresAt = Date.now() + 12 * 60 * 60_000;
    return session.user;
  }
  async reauthorize(
    token: string,
    secret: string,
    permission: string,
  ): Promise<SessionUser> {
    const user = this.require(token, permission);
    if (user.role !== "ADMIN") throw new Error("Admin authorization required");
    const record = this.users.findForLogin(user.username);
    if (!record) throw new Error("Admin authorization failed");
    const valid =
      (record.passwordHash
        ? await verify(record.passwordHash, secret)
        : false) ||
      (record.pinHash ? await verify(record.pinHash, secret) : false);
    if (!valid) {
      this.system(
        token,
        user.id,
        "FAILED_ADMIN_REAUTHORIZATION",
        "AUTH",
        "reauthorize",
        {},
      );
      throw new Error("Admin authorization failed");
    }
    this.system(token, user.id, "ADMIN_REAUTHORIZED", "AUTH", "reauthorize", {
      permission,
    });
    return user;
  }
  async authorizeAction(
    token: string,
    secret: string,
    permission: string,
  ): Promise<SessionUser> {
    const user = this.require(token, permission);
    const record = this.users.findForLogin(user.username);
    const now = Date.now();
    const eligible =
      record?.active === true &&
      (!record.lockedUntil || Date.parse(record.lockedUntil) <= now);
    const valid =
      eligible &&
      ((record.passwordHash
        ? await verify(record.passwordHash, secret)
        : false) ||
        (record.pinHash ? await verify(record.pinHash, secret) : false));
    if (!record || !valid) {
      this.system(
        token,
        user.id,
        "FAILED_ACTION_AUTHORIZATION",
        "AUTH",
        "authorizeAction",
        { permission },
      );
      throw new Error("Authorization failed");
    }
    this.system(
      token,
      user.id,
      "ACTION_AUTHORIZED",
      "AUTH",
      "authorizeAction",
      { permission },
    );
    return user;
  }
  logout(token: string): void {
    const session = this.sessions.get(token);
    if (session)
      this.system(token, session.user.id, "LOGOUT", "AUTH", "logout", {});
    this.sessions.delete(token);
  }
  log(
    token: string | null,
    input: {
      eventType: string;
      module: string;
      action: string;
      screen?: string | undefined;
      buttonId?: string | undefined;
      metadata?: unknown;
    },
  ): void {
    const user = token ? this.sessions.get(token)?.user : undefined;
    this.system(
      token,
      user?.id ?? null,
      input.eventType,
      input.module,
      input.action,
      input.metadata ?? {},
      input.screen,
      input.buttonId,
    );
  }
  audit(
    userId: string,
    sessionId: string | null,
    event: string,
    entityType: string | null,
    entityId: string | null,
    metadata: unknown,
  ): void {
    this.db
      .prepare(
        `INSERT INTO audit_logs(id,user_id,session_id,device_id,event,entity_type,entity_id,metadata_json,timestamp,branch_id) VALUES(?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        randomUUID(),
        userId,
        sessionId,
        this.identity.deviceId,
        event,
        entityType,
        entityId,
        JSON.stringify(metadata),
        new Date().toISOString(),
        this.identity.branchId,
      );
  }
  private system(
    sessionId: string | null,
    userId: string | null,
    eventType: string,
    module: string,
    action: string,
    metadata: unknown,
    screen?: string,
    buttonId?: string,
  ): void {
    this.db
      .prepare(
        `INSERT INTO system_logs(id,session_id,user_id,device_id,event_type,module,action,screen,button_id,metadata_json,timestamp) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        randomUUID(),
        sessionId,
        userId,
        this.identity.deviceId,
        eventType,
        module,
        action,
        screen ?? null,
        buttonId ?? null,
        JSON.stringify(metadata),
        new Date().toISOString(),
      );
  }
}
