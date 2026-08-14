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
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { InventoryRow, MenuSnapshot, Product } from "../../shared/domain";
import { appAlert, appConfirm, appPrompt } from "./dialogs";
import { errorMessage, formatIQD } from "./lib";

type RecipeDraftRow = {
  key: number;
  inventoryItemId: string;
  quantityBase: string;
};
let nextRecipeRowKey = 1;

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
  const [mode, setMode] = useState<"list" | "category">("list");
  const [editingProduct, setEditingProduct] = useState<Product | "new" | null>(
    null,
  );
  const [productError, setProductError] = useState("");
  const [productSaving, setProductSaving] = useState(false);
  const [recipeProduct, setRecipeProduct] = useState<Product | null>(null);
  const [recipeRows, setRecipeRows] = useState<RecipeDraftRow[]>([]);
  const [recipeError, setRecipeError] = useState("");
  const [recipeLoading, setRecipeLoading] = useState(false);
  const [recipeSaving, setRecipeSaving] = useState(false);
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
  const selectedProduct = editingProduct === "new" ? null : editingProduct;
  function openProductEditor(product: Product | "new") {
    setProductError("");
    setEditingProduct(product);
  }
  function closeProductEditor() {
    if (productSaving) return;
    setEditingProduct(null);
    setProductError("");
  }
  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const d = new FormData(event.currentTarget);
    setProductSaving(true);
    setProductError("");
    try {
      await window.cashierOS.saveProduct(token, {
        ...(selectedProduct ? { id: selectedProduct.id } : {}),
        categoryId: String(d.get("category")),
        name: String(d.get("name")),
        nameAr: selectedProduct?.nameAr ?? "",
        nameKu: String(d.get("nameKu") || ""),
        price: Number(d.get("price")),
        destination: d.get("destination") as "KITCHEN" | "CAFE",
        displayOrder: Number(d.get("order")),
        active: d.get("active") === "on",
        available: d.get("available") === "on",
      });
      setEditingProduct(null);
      await load();
      onChanged();
    } catch (e) {
      setProductError(errorMessage(e));
    } finally {
      setProductSaving(false);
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
  async function openRecipe(product: Product) {
    if (!stock.length)
      return await appAlert("Create inventory ingredients first.");
    setRecipeProduct(product);
    setRecipeRows([]);
    setRecipeError("");
    setRecipeLoading(true);
    try {
      const current = await window.cashierOS.recipe(token, product.id);
      setRecipeRows(
        current.length
          ? current.map((item) => ({
              key: nextRecipeRowKey++,
              inventoryItemId: item.inventoryItemId,
              quantityBase: String(item.quantityBase),
            }))
          : [
              {
                key: nextRecipeRowKey++,
                inventoryItemId: stock[0]!.id,
                quantityBase: "1",
              },
            ],
      );
    } catch (e) {
      setRecipeError(errorMessage(e));
    } finally {
      setRecipeLoading(false);
    }
  }
  function closeRecipe() {
    if (recipeSaving) return;
    setRecipeProduct(null);
    setRecipeRows([]);
    setRecipeError("");
  }
  function addRecipeRow() {
    const used = new Set(recipeRows.map((row) => row.inventoryItemId));
    const nextItem = stock.find((item) => !used.has(item.id)) ?? stock[0];
    if (!nextItem) return;
    setRecipeRows((rows) => [
      ...rows,
      {
        key: nextRecipeRowKey++,
        inventoryItemId: nextItem.id,
        quantityBase: "1",
      },
    ]);
  }
  function updateRecipeRow(
    key: number,
    field: "inventoryItemId" | "quantityBase",
    value: string,
  ) {
    setRecipeRows((rows) =>
      rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
  }
  async function saveRecipe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recipeProduct) return;
    const ingredientIds = recipeRows.map((row) => row.inventoryItemId);
    if (new Set(ingredientIds).size !== ingredientIds.length) {
      setRecipeError("Each ingredient can only appear once in a recipe.");
      return;
    }
    const items = recipeRows.map((row) => ({
      inventoryItemId: row.inventoryItemId,
      quantityBase: Number(row.quantityBase),
    }));
    if (
      items.some(
        (item) =>
          !Number.isSafeInteger(item.quantityBase) || item.quantityBase <= 0,
      )
    ) {
      setRecipeError(
        "Every ingredient quantity must be a positive whole number.",
      );
      return;
    }
    setRecipeSaving(true);
    setRecipeError("");
    try {
      await window.cashierOS.saveRecipe(token, recipeProduct.id, items);
      setRecipeProduct(null);
      setRecipeRows([]);
      await load();
      onChanged();
    } catch (e) {
      setRecipeError(errorMessage(e));
    } finally {
      setRecipeSaving(false);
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
            onClick={() => openProductEditor("new")}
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
      {editingProduct && (
        <Editor
          title={selectedProduct ? "Edit menu item" : "New menu item"}
          onCancel={closeProductEditor}
        >
          <form onSubmit={saveProduct} className="form-grid">
            <label>
              Name
              <input
                name="name"
                defaultValue={selectedProduct?.name ?? ""}
                maxLength={120}
                required
                autoFocus
              />
            </label>
            <label>
              Kurdish name (Sorani) <small>optional</small>
              <input
                name="nameKu"
                lang="ckb"
                dir="rtl"
                defaultValue={selectedProduct?.nameKu ?? ""}
                maxLength={120}
              />
            </label>
            <label>
              Category
              <select
                name="category"
                defaultValue={
                  selectedProduct?.categoryId ?? menu.categories[0]?.id
                }
              >
                {menu.categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Price (IQD)
              <input
                name="price"
                type="number"
                min="0"
                step="1"
                defaultValue={selectedProduct?.price ?? 0}
                required
              />
            </label>
            <label>
              Preparation station
              <select
                name="destination"
                defaultValue={selectedProduct?.destination ?? "KITCHEN"}
              >
                <option value="KITCHEN">Kitchen</option>
                <option value="CAFE">Cafe</option>
              </select>
            </label>
            <label>
              Display order
              <input
                name="order"
                type="number"
                min="0"
                step="1"
                defaultValue={
                  selectedProduct?.displayOrder ?? menu.products.length
                }
                required
              />
            </label>
            <label className="check-row">
              <input
                name="available"
                type="checkbox"
                defaultChecked={selectedProduct?.available ?? true}
              />
              Available for sale
            </label>
            <label className="check-row">
              <input
                name="active"
                type="checkbox"
                defaultChecked={selectedProduct?.active ?? true}
              />
              Visible on the menu
            </label>
            {productError && <p className="error">{productError}</p>}
            <div className="modal-actions">
              <button
                type="button"
                onClick={closeProductEditor}
                disabled={productSaving}
              >
                Cancel
              </button>
              <button className="primary" disabled={productSaving}>
                <Save size={17} aria-hidden="true" />
                {productSaving ? "Saving…" : "Save menu item"}
              </button>
            </div>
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
                      onClick={() => void openRecipe(p)}
                    >
                      <ChefHat size={15} aria-hidden="true" />
                      Recipe
                    </button>
                    <button
                      className="table-action"
                      onClick={() => openProductEditor(p)}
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
      {recipeProduct && (
        <div className="modal-backdrop">
          <section
            className="modal recipe-modal"
            aria-modal="true"
            role="dialog"
          >
            <header>
              <div>
                <h2>Recipe</h2>
                <small>{recipeProduct.name}</small>
              </div>
              <button
                className="icon-button"
                onClick={closeRecipe}
                aria-label="Close recipe editor"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <form className="form-grid" onSubmit={saveRecipe}>
              <div className="recipe-heading">
                <div>
                  <b>Ingredients</b>
                  <small>
                    {" "}
                    Quantity is entered in each ingredient's base unit.
                  </small>
                </div>
                <button
                  type="button"
                  onClick={addRecipeRow}
                  disabled={recipeLoading}
                >
                  <Plus size={16} aria-hidden="true" />
                  Add ingredient
                </button>
              </div>
              {recipeLoading ? (
                <p className="muted">Loading recipe…</p>
              ) : (
                <div className="recipe-rows">
                  {recipeRows.map((row) => {
                    const item = stock.find(
                      (candidate) => candidate.id === row.inventoryItemId,
                    );
                    return (
                      <div className="recipe-row" key={row.key}>
                        <label>
                          Ingredient
                          <select
                            value={row.inventoryItemId}
                            onChange={(event) =>
                              updateRecipeRow(
                                row.key,
                                "inventoryItemId",
                                event.target.value,
                              )
                            }
                          >
                            {stock.map((ingredient) => (
                              <option value={ingredient.id} key={ingredient.id}>
                                {ingredient.name}
                                {ingredient.active ? "" : " (inactive)"}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Quantity ({item?.baseUnit ?? "base unit"})
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={row.quantityBase}
                            onChange={(event) =>
                              updateRecipeRow(
                                row.key,
                                "quantityBase",
                                event.target.value,
                              )
                            }
                            required
                          />
                        </label>
                        <button
                          className="icon-button recipe-remove"
                          type="button"
                          onClick={() =>
                            setRecipeRows((rows) =>
                              rows.filter(
                                (candidate) => candidate.key !== row.key,
                              ),
                            )
                          }
                          aria-label={`Remove ${item?.name ?? "ingredient"}`}
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                  {!recipeRows.length && (
                    <div className="empty recipe-empty">
                      <b>No ingredients</b>
                      <span>This product will not deduct inventory.</span>
                    </div>
                  )}
                </div>
              )}
              {recipeError && <p className="error">{recipeError}</p>}
              <div className="modal-actions">
                <button
                  type="button"
                  onClick={closeRecipe}
                  disabled={recipeSaving}
                >
                  Cancel
                </button>
                <button
                  className="primary"
                  disabled={recipeLoading || recipeSaving}
                >
                  <Save size={17} aria-hidden="true" />
                  {recipeSaving ? "Saving…" : "Save recipe"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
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
