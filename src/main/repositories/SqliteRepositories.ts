import { randomUUID } from "node:crypto";
import type { Database } from "better-sqlite3";
import type {
  Category,
  MenuSnapshot,
  Product,
  RoleName,
} from "../../shared/domain";
import type { MenuRepository, UserRecord, UserRepository } from "./contracts";

type Identity = { deviceId: string; branchId: string };

export class SqliteUserRepository implements UserRepository {
  constructor(
    private readonly db: Database,
    private readonly identity: Identity,
  ) {}
  count(): number {
    return (
      this.db
        .prepare("SELECT count(*) count FROM users WHERE deleted_at IS NULL")
        .get() as { count: number }
    ).count;
  }
  findForLogin(username: string): UserRecord | null {
    const row = this.db
      .prepare(
        `SELECT u.id,u.username,u.display_name displayName,u.password_hash passwordHash,u.pin_hash pinHash,u.active,u.locked_until lockedUntil,r.name role
      FROM users u JOIN roles r ON r.id=u.role_id WHERE u.username=? AND u.deleted_at IS NULL`,
      )
      .get(username) as
      | (Omit<UserRecord, "permissions" | "active"> & {
          active: number;
          role: RoleName;
        })
      | undefined;
    return row
      ? {
          ...row,
          active: row.active === 1,
          permissions: this.permissions(row.id),
        }
      : null;
  }
  permissions(userId: string): string[] {
    return (
      this.db
        .prepare(
          `SELECT p.code FROM users u JOIN role_permissions rp ON rp.role_id=u.role_id JOIN permissions p ON p.id=rp.permission_id
      LEFT JOIN user_permissions up ON up.user_id=u.id AND up.permission_id=p.id WHERE u.id=? AND coalesce(up.allowed,1)=1
      UNION SELECT p.code FROM user_permissions up JOIN permissions p ON p.id=up.permission_id WHERE up.user_id=? AND up.allowed=1`,
        )
        .all(userId, userId) as { code: string }[]
    ).map((x) => x.code);
  }
  createFirstAdmin(input: {
    username: string;
    displayName: string;
    passwordHash: string;
  }): string {
    const id = randomUUID();
    const now = new Date().toISOString();
    const role = this.db
      .prepare("SELECT id FROM roles WHERE name='ADMIN'")
      .get() as { id: string };
    this.db
      .prepare(
        `INSERT INTO users(id,role_id,username,display_name,password_hash,created_at,updated_at,device_id,branch_id)
      VALUES(?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        id,
        role.id,
        input.username,
        input.displayName,
        input.passwordHash,
        now,
        now,
        this.identity.deviceId,
        this.identity.branchId,
      );
    return id;
  }
  recordLoginFailure(userId: string, lockedUntil: string | null): void {
    this.db
      .prepare(
        "UPDATE users SET failed_login_count=failed_login_count+1,locked_until=?,updated_at=? WHERE id=?",
      )
      .run(lockedUntil, new Date().toISOString(), userId);
  }
  recordLoginSuccess(userId: string): void {
    this.db
      .prepare(
        "UPDATE users SET failed_login_count=0,locked_until=NULL,updated_at=? WHERE id=?",
      )
      .run(new Date().toISOString(), userId);
  }
}

export class SqliteMenuRepository implements MenuRepository {
  constructor(
    private readonly db: Database,
    private readonly identity: Identity,
  ) {}
  snapshot(includeInactive = false): MenuSnapshot {
    const categoryRows = this.db
      .prepare(
        `SELECT id,name,name_ar nameAr,name_ku nameKu,display_order displayOrder,active FROM categories WHERE ${includeInactive ? "1=1" : "active=1"} AND deleted_at IS NULL ORDER BY display_order,name`,
      )
      .all() as Array<Omit<Category, "active"> & { active: number }>;
    const products = this.db
      .prepare(
        `SELECT id,category_id categoryId,name,name_ar nameAr,name_ku nameKu,price,sale_unit saleUnit,purchase_cost purchaseCost,image_path imagePath,destination,active,available,display_order displayOrder FROM products WHERE ${includeInactive ? "1=1" : "active=1"} AND deleted_at IS NULL ORDER BY display_order,name`,
      )
      .all() as (Omit<Product, "active" | "available"> & {
      active: number;
      available: number;
    })[];
    return {
      categories: categoryRows.map((c) => ({ ...c, active: c.active === 1 })),
      products: products.map((p) => ({
        ...p,
        active: p.active === 1,
        available: p.available === 1,
      })),
    };
  }
  productsByIds(ids: string[]): Product[] {
    if (!ids.length) return [];
    const rows = this.db
      .prepare(
        `SELECT id,category_id categoryId,name,name_ar nameAr,name_ku nameKu,price,sale_unit saleUnit,purchase_cost purchaseCost,image_path imagePath,destination,active,available,display_order displayOrder FROM products WHERE id IN (${ids.map(() => "?").join(",")}) AND deleted_at IS NULL`,
      )
      .all(...ids) as (Omit<Product, "active" | "available"> & {
      active: number;
      available: number;
    })[];
    return rows.map((p) => ({
      ...p,
      active: p.active === 1,
      available: p.available === 1,
    }));
  }
  saveCategory(
    input: Omit<Category, "id" | "nameKu"> & {
      id?: string;
      nameKu?: string | null;
      active: boolean;
    },
    actorId: string,
  ): string {
    const id = input.id ?? randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO categories(id,name,name_ar,name_ku,display_order,active,created_at,updated_at,created_by,updated_by,device_id,branch_id)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,name_ar=excluded.name_ar,name_ku=excluded.name_ku,display_order=excluded.display_order,active=excluded.active,updated_at=excluded.updated_at,updated_by=excluded.updated_by,version=version+1`,
      )
      .run(
        id,
        input.name,
        input.nameAr,
        input.nameKu ?? null,
        input.displayOrder,
        input.active ? 1 : 0,
        now,
        now,
        actorId,
        actorId,
        this.identity.deviceId,
        this.identity.branchId,
      );
    return id;
  }
  saveProduct(
    input: Omit<Product, "id" | "imagePath"> & { id?: string },
    actorId: string,
  ): string {
    if (
      input.id &&
      this.db
        .prepare(
          `SELECT 1 FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN cashier_shifts s ON s.id=o.shift_id WHERE oi.product_id=? AND oi.sale_unit<>? AND o.status='PAID' AND s.status='OPEN' LIMIT 1`,
        )
        .get(input.id, input.saleUnit ?? "piece")
    )
      throw new Error(
        "Close all cash drawers with sales of this item before changing its selling unit",
      );
    const id = input.id ?? randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO products(id,category_id,name,name_ar,name_ku,price,sale_unit,purchase_cost,destination,display_order,active,available,created_at,updated_at,created_by,updated_by,device_id,branch_id)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET category_id=excluded.category_id,name=excluded.name,name_ar=excluded.name_ar,name_ku=excluded.name_ku,price=excluded.price,sale_unit=excluded.sale_unit,purchase_cost=excluded.purchase_cost,destination=excluded.destination,display_order=excluded.display_order,active=excluded.active,available=excluded.available,updated_at=excluded.updated_at,updated_by=excluded.updated_by,version=version+1`,
      )
      .run(
        id,
        input.categoryId,
        input.name,
        input.nameAr,
        input.nameKu,
        input.price,
        input.saleUnit ?? "piece",
        input.purchaseCost ?? null,
        input.destination,
        input.displayOrder,
        input.active ? 1 : 0,
        input.available ? 1 : 0,
        now,
        now,
        actorId,
        actorId,
        this.identity.deviceId,
        this.identity.branchId,
      );
    return id;
  }
}
