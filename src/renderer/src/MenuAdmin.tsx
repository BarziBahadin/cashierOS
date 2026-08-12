import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ChefHat,
  Eye,
  EyeOff,
  ImagePlus,
  PackageCheck,
  PackageX,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import type { InventoryRow, MenuSnapshot, Product } from "../../shared/domain";
import { appAlert, appConfirm, appPrompt } from "./dialogs";
import { errorMessage, formatIQD } from "./lib";

export function MenuAdmin({
  token,
  onChanged,
}: {
  token: string;
  onChanged: () => void;
}) {
  const [menu, setMenu] = useState<MenuSnapshot>({
    categories: [],
    products: [],
  });
  const [stock, setStock] = useState<InventoryRow[]>([]);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"list" | "category" | "product">("list");
  async function load() {
    try {
      const [m, i] = await Promise.all([
        window.cashierOS.adminMenu(token),
        window.cashierOS.inventory(token),
      ]);
      setMenu(m);
      setStock(i);
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function category(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const d = new FormData(event.currentTarget);
    try {
      await window.cashierOS.saveCategory(token, {
        name: String(d.get("name")),
        nameAr: String(d.get("nameAr") || ""),
        displayOrder: Number(d.get("order")),
        active: true,
      });
      setMode("list");
      await load();
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  async function product(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const d = new FormData(event.currentTarget);
    try {
      await window.cashierOS.saveProduct(token, {
        categoryId: String(d.get("category")),
        name: String(d.get("name")),
        nameKu: String(d.get("nameKu") || ""),
        price: Number(d.get("price")),
        destination: d.get("destination") as "KITCHEN" | "CAFE",
        displayOrder: Number(d.get("order")),
        active: true,
        available: true,
      });
      setMode("list");
      await load();
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  async function image(product: Product, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await window.cashierOS.uploadProductImage(
        token,
        product.id,
        await file.arrayBuffer(),
      );
      await load();
      onChanged();
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  async function recipe(product: Product) {
    if (!stock.length)
      return await appAlert("Create inventory ingredients first.");
    const current = await window.cashierOS.recipe(token, product.id);
    const example =
      current.map((x) => `${x.inventoryName}:${x.quantityBase}`).join(", ") ||
      `${stock[0]!.name}:1`;
    const raw = await appPrompt(
      `Recipe as Ingredient:base quantity, separated by commas.\nAvailable: ${stock.map((x) => `${x.name} (${x.baseUnit})`).join(", ")}`,
      example,
    );
    if (raw === null) return;
    try {
      const items = raw
        .split(",")
        .filter(Boolean)
        .map((part) => {
          const [name, quantity] = part.split(":").map((x) => x.trim());
          const item = stock.find(
            (x) => x.name.toLowerCase() === name?.toLowerCase(),
          );
          if (!item) throw new Error(`Unknown ingredient: ${name}`);
          return { inventoryItemId: item.id, quantityBase: Number(quantity) };
        });
      await window.cashierOS.saveRecipe(token, product.id, items);
      await appAlert("Recipe saved.");
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  async function toggle(product: Product, field: "active" | "available") {
    try {
      await window.cashierOS.saveProduct(token, {
        id: product.id,
        categoryId: product.categoryId,
        name: product.name,
        nameAr: product.nameAr ?? "",
        nameKu: product.nameKu ?? "",
        price: product.price,
        destination: product.destination,
        displayOrder: product.displayOrder,
        active: field === "active" ? !product.active : product.active,
        available:
          field === "available" ? !product.available : product.available,
      });
      await load();
      onChanged();
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  async function edit(product: Product) {
    const name = await appPrompt("Product name", product.name);
    if (!name) return;
    const price = Number(await appPrompt("Price (IQD)", String(product.price)));
    const nameKu = await appPrompt(
      "Kurdish name (Sorani)",
      product.nameKu ?? "",
    );
    try {
      await window.cashierOS.saveProduct(token, {
        id: product.id,
        categoryId: product.categoryId,
        name,
        nameAr: product.nameAr ?? "",
        nameKu: nameKu ?? product.nameKu ?? "",
        price,
        destination: ((await appPrompt(
          "Station: KITCHEN or CAFE",
          product.destination,
        )) || product.destination) as "KITCHEN" | "CAFE",
        displayOrder: Number(
          await appPrompt("Display order", String(product.displayOrder)),
        ),
        active: product.active,
        available: product.available,
      });
      await load();
      onChanged();
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  async function editCategory() {
    const selected = await appPrompt(
      `Category to edit:\n${menu.categories.map((c) => c.name).join(", ")}`,
    );
    const item = menu.categories.find(
      (c) => c.name.toLowerCase() === selected?.toLowerCase(),
    );
    if (!item) return;
    const name = await appPrompt("Category name", item.name);
    if (!name) return;
    try {
      await window.cashierOS.saveCategory(token, {
        id: item.id,
        name,
        nameAr: item.nameAr ?? "",
        displayOrder: Number(
          await appPrompt("Display order", String(item.displayOrder)),
        ),
        active: await appConfirm("Keep this category active?"),
      });
      await load();
      onChanged();
    } catch (e) {
      await appAlert(errorMessage(e));
    }
  }
  return (
    <section className="admin-page full">
      <header className="page-title">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Menu management</h1>
          <p>One menu powers cashier cards, recipes and printer routing.</p>
        </div>
        <div className="actions">
          <button onClick={() => void editCategory()}>
            <Pencil size={16} aria-hidden="true" />
            Edit categories
          </button>
          <button onClick={() => setMode("category")}>
            <Plus size={17} aria-hidden="true" />
            Category
          </button>
          <button
            className="primary"
            onClick={() => setMode("product")}
            disabled={!menu.categories.length}
          >
            <Plus size={17} aria-hidden="true" />
            Menu item
          </button>
        </div>
      </header>
      {error && <p className="error banner admin-banner">{error}</p>}
      {mode === "category" && (
        <Editor title="New category" onCancel={() => setMode("list")}>
          <form onSubmit={category} className="form-grid">
            <label>
              Name
              <input name="name" required autoFocus />
            </label>
            <label>
              Arabic name <small>optional</small>
              <input name="nameAr" dir="rtl" />
            </label>
            <label>
              Display order
              <input
                name="order"
                type="number"
                min="0"
                defaultValue={menu.categories.length}
              />
            </label>
            <button className="primary">Save category</button>
          </form>
        </Editor>
      )}
      {mode === "product" && (
        <Editor title="New menu item" onCancel={() => setMode("list")}>
          <form onSubmit={product} className="form-grid">
            <label>
              Name
              <input name="name" required autoFocus />
            </label>
            <label>
              Kurdish name (Sorani) <small>optional</small>
              <input name="nameKu" lang="ckb" dir="rtl" />
            </label>
            <label>
              Category
              <select name="category">
                {menu.categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Price (IQD)
              <input name="price" type="number" min="0" step="1" required />
            </label>
            <label>
              Preparation station
              <select name="destination">
                <option>KITCHEN</option>
                <option>CAFE</option>
              </select>
            </label>
            <label>
              Display order
              <input
                name="order"
                type="number"
                min="0"
                defaultValue={menu.products.length}
              />
            </label>
            <button className="primary">Save menu item</button>
          </form>
        </Editor>
      )}
      <div className="data-table">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Station</th>
              <th>Price</th>
              <th>Configuration</th>
            </tr>
          </thead>
          <tbody>
            {menu.products.map((p) => (
              <tr key={p.id}>
                <td>
                  <b>{p.name}</b>
                  {p.nameKu && (
                    <span className="sorani-name" lang="ckb" dir="rtl">
                      {p.nameKu}
                    </span>
                  )}
                  <br />
                  <small>{p.available ? "Available" : "Out of stock"}</small>
                </td>
                <td>
                  {menu.categories.find((c) => c.id === p.categoryId)?.name}
                </td>
                <td>
                  <i className={`station ${p.destination.toLowerCase()}`} />
                  {p.destination}
                </td>
                <td>{formatIQD(p.price)}</td>
                <td>
                  <div className="row-actions">
                    <button
                      className="table-action"
                      onClick={() => void recipe(p)}
                    >
                      <ChefHat size={15} aria-hidden="true" />
                      Recipe
                    </button>
                    <button
                      className="table-action"
                      onClick={() => void edit(p)}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      className="table-action"
                      onClick={() => void toggle(p, "available")}
                    >
                      {p.available ? (
                        <PackageX size={15} aria-hidden="true" />
                      ) : (
                        <PackageCheck size={15} aria-hidden="true" />
                      )}
                      {p.available ? "Out of stock" : "Make available"}
                    </button>
                    <button
                      className="table-action danger"
                      onClick={() => void toggle(p, "active")}
                    >
                      {p.active ? (
                        <EyeOff size={15} aria-hidden="true" />
                      ) : (
                        <Eye size={15} aria-hidden="true" />
                      )}
                      {p.active ? "Hide" : "Activate"}
                    </button>
                    <label className="table-action upload">
                      <ImagePlus size={15} aria-hidden="true" />
                      Image
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void image(p, e)}
                      />
                    </label>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!menu.products.length && (
          <div className="empty">
            <b>No menu items yet</b>
            <span>Create a category, then add the first item.</span>
          </div>
        )}
      </div>
    </section>
  );
}
function Editor({
  title,
  onCancel,
  children,
}: {
  title: string;
  onCancel: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="modal-backdrop">
      <section className="modal">
        <header>
          <h2>{title}</h2>
          <button className="icon-button" onClick={onCancel} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
