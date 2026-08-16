import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { AppDatabase } from "../src/main/database/Database";
import { MediaService } from "../src/main/services/MediaService";
import type { SessionUser } from "../src/shared/domain";

describe("local product media", () => {
  let folder: string, appDb: AppDatabase, user: SessionUser, productId: string;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cashieros-media-"));
    appDb = new AppDatabase(join(folder, "test.db"));
    const db = appDb.connection,
      identity = appDb.identity(),
      stamp = new Date().toISOString(),
      role = db.prepare("SELECT id FROM roles WHERE name='ADMIN'").get() as {
        id: string;
      },
      userId = randomUUID(),
      categoryId = randomUUID();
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
    db.prepare(
      "INSERT INTO categories(id,name,display_order,active,created_at,updated_at,created_by,updated_by,device_id,branch_id) VALUES(?,?,0,1,?,?,?,?,?,?)",
    ).run(
      categoryId,
      "Menu",
      stamp,
      stamp,
      userId,
      userId,
      identity.deviceId,
      identity.branchId,
    );
    productId = randomUUID();
    db.prepare(
      "INSERT INTO products(id,category_id,name,price,destination,active,available,created_at,updated_at,created_by,updated_by,device_id,branch_id) VALUES(?,?,?,1000,'KITCHEN',1,1,?,?,?,?,?,?)",
    ).run(
      productId,
      categoryId,
      "Item",
      stamp,
      stamp,
      userId,
      userId,
      identity.deviceId,
      identity.branchId,
    );
  });
  afterEach(() => {
    appDb.close();
    rmSync(folder, { recursive: true, force: true });
  });
  it("fits large input into a portable 600px WebP and stores a relative reference", async () => {
    const source = await sharp({
        create: {
          width: 1600,
          height: 1000,
          channels: 3,
          background: "#cc5533",
        },
      })
        .png()
        .toBuffer(),
      array = source.buffer.slice(
        source.byteOffset,
        source.byteOffset + source.byteLength,
      ) as ArrayBuffer;
    const service = new MediaService(appDb.connection, join(folder, "media"));
    const reference = await service.productImage(productId, array, user);
    expect(reference).toBe(`products/${productId}.webp`);
    const output = readFileSync(join(folder, "media", reference)),
      metadata = await sharp(output).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(600);
    expect(metadata.height).toBe(600);
    expect(output.byteLength).toBeLessThan(source.byteLength);
    await service.removeProductImage(productId, user);
    expect(existsSync(join(folder, "media", reference))).toBe(false);
    expect(
      appDb.connection
        .prepare("SELECT image_path imagePath FROM products WHERE id=?")
        .get(productId),
    ).toEqual({ imagePath: null });
  });
});
