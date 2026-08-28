import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AppDatabase } from "../src/main/database/Database";
import { SqliteUserRepository } from "../src/main/repositories/SqliteRepositories";
import { AdminService } from "../src/main/services/AdminService";
import { AuthService } from "../src/main/services/AuthService";

describe("action reauthorization", () => {
  let folder: string;
  let appDb: AppDatabase;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cashieros-auth-"));
    appDb = new AppDatabase(join(folder, "test.db"));
  });

  afterEach(() => {
    appDb.close();
    rmSync(folder, { recursive: true, force: true });
  });

  it("lets an authorized cashier confirm an action with their own secret", async () => {
    const identity = appDb.identity();
    const users = new SqliteUserRepository(appDb.connection, identity);
    const auth = new AuthService(appDb.connection, users, identity);
    await auth.setup({
      restaurantName: "Test Restaurant",
      currency: "IQD",
      username: "admin",
      displayName: "Administrator",
      password: "admin-password",
      serviceBasisPoints: 0,
    });
    const adminLogin = await auth.login("admin", "admin-password");
    const admin = new AdminService(appDb.connection, identity);
    const cashierId = await admin.saveUser(
      {
        username: "cashier",
        displayName: "Cashier",
        role: "CASHIER",
        pin: "1234",
        active: true,
      },
      adminLogin.user,
    );
    admin.setUserPermission(cashierId, "orders.void", true, adminLogin.user);
    const cashierLogin = await auth.login("cashier", "1234");

    const cashierAuthorization = await auth.authorizeAction(
      cashierLogin.token,
      "1234",
      "orders.void",
    );

    expect(cashierAuthorization.role).toBe("CASHIER");
    expect(cashierAuthorization.permissions).toContain("orders.void");
    await expect(
      auth.authorizeAction(cashierLogin.token, "wrong-password", "orders.void"),
    ).rejects.toThrow("Authorization failed");
  });
});
