import { mkdirSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import type { Database } from "better-sqlite3";
import type { SessionUser } from "../../shared/domain";

export class MediaService {
  constructor(
    private readonly db: Database,
    private readonly mediaRoot: string,
  ) {}
  async productImage(
    productId: string,
    data: ArrayBuffer,
    user: SessionUser,
  ): Promise<string> {
    if (data.byteLength === 0 || data.byteLength > 15 * 1024 * 1024)
      throw new Error("Image must be between 1 byte and 15 MB");
    const product = this.db
      .prepare("SELECT id FROM products WHERE id=? AND deleted_at IS NULL")
      .get(productId);
    if (!product) throw new Error("Product not found");
    const folder = join(this.mediaRoot, "products");
    mkdirSync(folder, { recursive: true });
    const path = join(folder, `${productId}.webp`);
    await sharp(Buffer.from(data))
      .rotate()
      .resize(600, 600, {
        fit: "contain",
        position: "centre",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality: 82, effort: 5 })
      .toFile(path);
    const reference = `products/${productId}.webp`;
    this.db
      .prepare(
        "UPDATE products SET image_path=?,updated_at=?,updated_by=?,version=version+1 WHERE id=?",
      )
      .run(reference, new Date().toISOString(), user.id, productId);
    return reference;
  }

  async removeProductImage(
    productId: string,
    user: SessionUser,
  ): Promise<void> {
    const product = this.db
      .prepare(
        "SELECT image_path imagePath FROM products WHERE id=? AND deleted_at IS NULL",
      )
      .get(productId) as { imagePath: string | null } | undefined;
    if (!product) throw new Error("Product not found");
    this.db
      .prepare(
        "UPDATE products SET image_path=NULL,updated_at=?,updated_by=?,version=version+1 WHERE id=?",
      )
      .run(new Date().toISOString(), user.id, productId);
    await rm(join(this.mediaRoot, "products", `${productId}.webp`), {
      force: true,
    });
  }
}
