import type {
  Category,
  MenuSnapshot,
  Product,
  SessionUser,
} from "../../shared/domain";

export interface UserRecord extends SessionUser {
  passwordHash: string | null;
  pinHash: string | null;
  active: boolean;
  lockedUntil: string | null;
}

export interface UserRepository {
  count(): number;
  findForLogin(username: string): UserRecord | null;
  createFirstAdmin(input: {
    username: string;
    displayName: string;
    passwordHash: string;
  }): string;
  permissions(userId: string): string[];
  recordLoginFailure(userId: string, lockedUntil: string | null): void;
  recordLoginSuccess(userId: string): void;
}

export interface MenuRepository {
  snapshot(includeInactive?: boolean): MenuSnapshot;
  productsByIds(ids: string[]): Product[];
  saveCategory(
    input: Omit<Category, "id" | "nameKu"> & {
      id?: string;
      nameKu?: string | null;
      active: boolean;
    },
    actorId: string,
  ): string;
  saveProduct(
    input: Omit<Product, "id" | "imagePath"> & { id?: string },
    actorId: string,
  ): string;
}
