import { useEffect, useState, type FormEvent } from "react";
import {
  ChefHat,
  Eye,
  EyeOff,
  ImagePlus,
  ImageOff,
  PackageCheck,
  PackageX,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { InventoryRow, MenuSnapshot, Product } from "../../shared/domain";
import { appAlert } from "./dialogs";
import { errorMessage, formatIQD } from "./lib";
import { useI18n } from "./i18n";

type RecipeDraftRow = {
  key: number;
  inventoryItemId: string;
  quantityBase: string;
};
type CategoryDraft = MenuSnapshot["categories"][number];
let nextRecipeRowKey = 1;

export function MenuAdmin({
  token,
  onChanged,
}: {
  token: string;
  onChanged: () => void;
}) {
  const { t, name, language } = useI18n();
  const [menu, setMenu] = useState<MenuSnapshot>({
    categories: [],
    products: [],
  });
  const [stock, setStock] = useState<InventoryRow[]>([]);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [mode, setMode] = useState<"list" | "category" | "categories">("list");
  const [categoryDrafts, setCategoryDrafts] = useState<CategoryDraft[]>([]);
  const [categoryError, setCategoryError] = useState("");
  const [categorySaving, setCategorySaving] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | "new" | null>(
    null,
  );
  const [productError, setProductError] = useState("");
  const [productSaving, setProductSaving] = useState(false);
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [removeProductPhoto, setRemoveProductPhoto] = useState(false);
  const [recipeProduct, setRecipeProduct] = useState<Product | null>(null);
  const [recipeRows, setRecipeRows] = useState<RecipeDraftRow[]>([]);
  const [recipeError, setRecipeError] = useState("");
  const [recipeLoading, setRecipeLoading] = useState(false);
  const [recipeSaving, setRecipeSaving] = useState(false);
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const visibleProducts = normalizedSearch
    ? menu.products.filter((product) => {
        const category = menu.categories.find(
          (candidate) => candidate.id === product.categoryId,
        );
        return [
          product.name,
          product.nameKu,
          product.nameAr,
          category?.name,
          category?.nameKu,
          category?.nameAr,
          product.destination,
          String(product.price),
        ].some((value) =>
          String(value ?? "")
            .toLocaleLowerCase()
            .includes(normalizedSearch),
        );
      })
    : menu.products;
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
        nameAr: "",
        nameKu: String(d.get("nameKu") || ""),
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
    setProductImageFile(null);
    setRemoveProductPhoto(false);
    setEditingProduct(product);
  }
  function closeProductEditor() {
    if (productSaving) return;
    setEditingProduct(null);
    setProductError("");
    setProductImageFile(null);
    setRemoveProductPhoto(false);
  }
  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const d = new FormData(event.currentTarget);
    setProductSaving(true);
    setProductError("");
    try {
      const productId = await window.cashierOS.saveProduct(token, {
        ...(selectedProduct ? { id: selectedProduct.id } : {}),
        categoryId: String(d.get("category")),
        name: String(d.get("name")),
        nameAr: selectedProduct?.nameAr ?? "",
        nameKu: String(d.get("nameKu") || ""),
        price: Number(d.get("price")),
        saleUnit: d.get("saleUnit") as "piece" | "kg",
        purchaseCost:
          d.get("purchaseCost") === "" ? null : Number(d.get("purchaseCost")),
        destination: d.get("destination") as "KITCHEN" | "CAFE",
        displayOrder: Number(d.get("order")),
        active: d.get("active") === "on",
        available: d.get("available") === "on",
      });
      if (removeProductPhoto && selectedProduct?.imagePath) {
        await window.cashierOS.removeProductImage(token, productId);
      }
      if (productImageFile) {
        await window.cashierOS.uploadProductImage(
          token,
          productId,
          await productImageFile.arrayBuffer(),
        );
      }
      setEditingProduct(null);
      setProductImageFile(null);
      setRemoveProductPhoto(false);
      await load();
      onChanged();
    } catch (e) {
      setProductError(errorMessage(e));
    } finally {
      setProductSaving(false);
    }
  }
  async function openRecipe(product: Product) {
    if (!stock.length)
      return await appAlert(t("Create inventory ingredients first."));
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
      setRecipeError(t("Each ingredient can only appear once in a recipe."));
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
        t("Every ingredient quantity must be a positive whole number."),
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
        saleUnit: product.saleUnit ?? "piece",
        purchaseCost: product.purchaseCost ?? null,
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
  function openCategoryEditor() {
    setCategoryError("");
    setCategoryDrafts(menu.categories.map((category) => ({ ...category })));
    setMode("categories");
  }
  function updateCategoryDraft(
    id: string,
    field: "name" | "nameKu" | "displayOrder" | "active",
    value: string | number | boolean,
  ) {
    setCategoryDrafts((categories) =>
      categories.map((category) =>
        category.id === id ? { ...category, [field]: value } : category,
      ),
    );
  }
  async function saveCategories(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (categoryDrafts.some((category) => !category.name.trim())) {
      setCategoryError(t("Every category needs an English name."));
      return;
    }
    setCategorySaving(true);
    setCategoryError("");
    try {
      await Promise.all(
        categoryDrafts.map((category) =>
          window.cashierOS.saveCategory(token, {
            id: category.id,
            name: category.name.trim(),
            nameAr: category.nameAr ?? "",
            nameKu: category.nameKu?.trim() ?? "",
            displayOrder: category.displayOrder,
            active: category.active,
          }),
        ),
      );
      setMode("list");
      await load();
      onChanged();
    } catch (e) {
      setCategoryError(errorMessage(e));
    } finally {
      setCategorySaving(false);
    }
  }
  return (
    <section className="admin-page full">
      <header className="page-title">
        <div>
          <p className="eyebrow">{t("ADMINISTRATION")}</p>
          <h1>{t("Menu management")}</h1>
          <p>
            {t("One menu powers cashier cards, recipes and printer routing.")}
          </p>
        </div>
        <div className="actions">
          <button onClick={openCategoryEditor}>
            <Pencil size={16} aria-hidden="true" />
            {t("Edit categories")}
          </button>
          <button onClick={() => setMode("category")}>
            <Plus size={17} aria-hidden="true" />
            {t("Category")}
          </button>
          <button
            className="primary"
            onClick={() => openProductEditor("new")}
            disabled={!menu.categories.length}
          >
            <Plus size={17} aria-hidden="true" />
            {t("Menu item")}
          </button>
        </div>
      </header>
      {error && <p className="error banner admin-banner">{error}</p>}
      {mode === "category" && (
        <Editor title={t("New category")} onCancel={() => setMode("list")}>
          <form onSubmit={category} className="form-grid">
            <label>
              {t("Name")}
              <input name="name" required autoFocus />
            </label>
            <label>
              {t("Kurdish name (Sorani)")} <small>{t("optional")}</small>
              <input name="nameKu" lang="ckb" dir="rtl" />
            </label>
            <label>
              {t("Display order")}
              <input
                name="order"
                type="number"
                min="0"
                defaultValue={menu.categories.length}
              />
            </label>
            <button className="primary">{t("Save category")}</button>
          </form>
        </Editor>
      )}
      {mode === "categories" && (
        <Editor
          title={t("Edit categories")}
          onCancel={() => !categorySaving && setMode("list")}
          wide
        >
          <form className="category-table-form" onSubmit={saveCategories}>
            <div className="data-table category-edit-table">
              <table>
                <thead>
                  <tr>
                    <th>{t("Name")}</th>
                    <th>{t("Kurdish name (Sorani)")}</th>
                    <th>{t("Display order")}</th>
                    <th>{t("Active")}</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryDrafts.map((category, index) => (
                    <tr key={category.id}>
                      <td>
                        <input
                          value={category.name}
                          onChange={(event) =>
                            updateCategoryDraft(
                              category.id,
                              "name",
                              event.target.value,
                            )
                          }
                          maxLength={100}
                          required
                          autoFocus={index === 0}
                        />
                      </td>
                      <td>
                        <input
                          value={category.nameKu ?? ""}
                          onChange={(event) =>
                            updateCategoryDraft(
                              category.id,
                              "nameKu",
                              event.target.value,
                            )
                          }
                          maxLength={100}
                          lang="ckb"
                          dir="rtl"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={category.displayOrder}
                          onChange={(event) =>
                            updateCategoryDraft(
                              category.id,
                              "displayOrder",
                              Number(event.target.value),
                            )
                          }
                          required
                        />
                      </td>
                      <td>
                        <label className="table-check">
                          <input
                            type="checkbox"
                            checked={category.active}
                            onChange={(event) =>
                              updateCategoryDraft(
                                category.id,
                                "active",
                                event.target.checked,
                              )
                            }
                          />
                          <span>
                            {t(category.active ? "Active" : "Inactive")}
                          </span>
                        </label>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {categoryError && <p className="error">{categoryError}</p>}
            <div className="modal-actions">
              <button
                type="button"
                onClick={() => setMode("list")}
                disabled={categorySaving}
              >
                {t("Cancel")}
              </button>
              <button className="primary" disabled={categorySaving}>
                <Save size={17} aria-hidden="true" />
                {t(categorySaving ? "Saving…" : "Save changes")}
              </button>
            </div>
          </form>
        </Editor>
      )}
      {editingProduct && (
        <Editor
          title={t(selectedProduct ? "Edit menu item" : "New menu item")}
          onCancel={closeProductEditor}
        >
          <form onSubmit={saveProduct} className="form-grid">
            <label>
              {t("Name")}
              <input
                name="name"
                defaultValue={selectedProduct?.name ?? ""}
                maxLength={120}
                required
                autoFocus
              />
            </label>
            <label>
              {t("Kurdish name (Sorani)")} <small>{t("optional")}</small>
              <input
                name="nameKu"
                lang="ckb"
                dir="rtl"
                defaultValue={selectedProduct?.nameKu ?? ""}
                maxLength={120}
              />
            </label>
            <label>
              {t("Category")}
              <select
                name="category"
                defaultValue={
                  selectedProduct?.categoryId ?? menu.categories[0]?.id
                }
              >
                {menu.categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {name(c)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Selling price per unit (IQD)")}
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
              {t("Sold by")}
              <select
                name="saleUnit"
                defaultValue={selectedProduct?.saleUnit ?? "piece"}
              >
                <option value="piece">{t("Fixed quantity (pieces)")}</option>
                <option value="kg">{t("Weight (kg, up to 3 decimals)")}</option>
              </select>
            </label>
            <label>
              {t("Purchase cost per unit (IQD)")}
              <input
                name="purchaseCost"
                type="number"
                min="0"
                step="1"
                defaultValue={selectedProduct?.purchaseCost ?? ""}
                placeholder={t("Not recorded")}
              />
              <small>
                {t(
                  "Enter the cost per kg or per piece. Review it when closing the cash drawer.",
                )}
              </small>
            </label>
            <label>
              {t("Preparation station")}
              <select
                name="destination"
                defaultValue={selectedProduct?.destination ?? "KITCHEN"}
              >
                <option value="KITCHEN">{t("Kitchen")}</option>
                <option value="CAFE">{t("Cafe")}</option>
              </select>
            </label>
            <label>
              {t("Display order")}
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
            <label>
              {t("Product photo")} <small>{t("optional")}</small>
              {selectedProduct?.imagePath && !removeProductPhoto && (
                <span className="product-photo-preview">
                  <img
                    src={`cashier-media://products/${selectedProduct.id}`}
                    alt={t("Current product photo")}
                  />
                  <small>{t("Current photo")}</small>
                  <button
                    type="button"
                    className="remove-photo-button"
                    onClick={() => {
                      setProductImageFile(null);
                      setRemoveProductPhoto(true);
                    }}
                  >
                    <ImageOff size={16} aria-hidden="true" />
                    {t("Remove photo")}
                  </button>
                </span>
              )}
              {selectedProduct?.imagePath && removeProductPhoto && (
                <span className="photo-removal-note">
                  {t("Photo will be removed when you save.")}
                  <button
                    type="button"
                    onClick={() => setRemoveProductPhoto(false)}
                  >
                    {t("Undo")}
                  </button>
                </span>
              )}
              <span className="product-photo-input">
                <ImagePlus size={18} aria-hidden="true" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    (() => {
                      setProductImageFile(event.target.files?.[0] ?? null);
                      if (event.target.files?.[0]) setRemoveProductPhoto(false);
                    })()
                  }
                />
              </span>
              {productImageFile && <small>{productImageFile.name}</small>}
            </label>
            <label className="check-row">
              <input
                name="available"
                type="checkbox"
                defaultChecked={selectedProduct?.available ?? true}
              />
              {t("Available for sale")}
            </label>
            <label className="check-row">
              <input
                name="active"
                type="checkbox"
                defaultChecked={selectedProduct?.active ?? true}
              />
              {t("Visible on the menu")}
            </label>
            {productError && <p className="error">{productError}</p>}
            <div className="modal-actions">
              <button
                type="button"
                onClick={closeProductEditor}
                disabled={productSaving}
              >
                {t("Cancel")}
              </button>
              <button className="primary" disabled={productSaving}>
                <Save size={17} aria-hidden="true" />
                {t(productSaving ? "Saving…" : "Save menu item")}
              </button>
            </div>
          </form>
        </Editor>
      )}
      <div className="menu-search-bar">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder={t("Search menu items…")}
          aria-label={t("Search menu items")}
        />
        {searchQuery && (
          <button type="button" onClick={() => setSearchQuery("")}>
            {t("Clear")}
          </button>
        )}
      </div>
      <div className="data-table menu-products-table">
        <table>
          <thead>
            <tr>
              <th>{t("Item")}</th>
              <th>{t("Category")}</th>
              <th>{t("Station")}</th>
              <th>{t("Price")}</th>
              <th>{t("Configuration")}</th>
            </tr>
          </thead>
          <tbody>
            {visibleProducts.map((p) => (
              <tr key={p.id}>
                <td>
                  <b>{name(p)}</b>
                  {p.nameKu && language === "en" && (
                    <span className="sorani-name" lang="ckb" dir="rtl">
                      {p.nameKu}
                    </span>
                  )}
                  <br />
                  <small>{t(p.available ? "Available" : "Out of stock")}</small>
                </td>
                <td>
                  {menu.categories.find((c) => c.id === p.categoryId)
                    ? name(menu.categories.find((c) => c.id === p.categoryId)!)
                    : ""}
                </td>
                <td>
                  <i className={`station ${p.destination.toLowerCase()}`} />
                  {p.destination}
                </td>
                <td>
                  {formatIQD(p.price)} / {t(p.saleUnit ?? "piece")}
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      className="table-action"
                      onClick={() => void openRecipe(p)}
                    >
                      <ChefHat size={15} aria-hidden="true" />
                      {t("Recipe")}
                    </button>
                    <button
                      className="table-action"
                      onClick={() => openProductEditor(p)}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      {t("Edit")}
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
                      {t(p.available ? "Out of stock" : "Make available")}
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
                      {t(p.active ? "Hide" : "Activate")}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!menu.products.length && (
          <div className="empty">
            <b>{t("No menu items yet")}</b>
            <span>{t("Create a category, then add the first item.")}</span>
          </div>
        )}
        {!!menu.products.length && !visibleProducts.length && (
          <div className="empty">
            <b>{t("No matching menu items")}</b>
            <span>{t("Try another name, category, or station.")}</span>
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
                <h2>{t("Recipe")}</h2>
                <small>{name(recipeProduct)}</small>
              </div>
              <button
                className="icon-button"
                onClick={closeRecipe}
                aria-label={t("Close recipe editor")}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <form className="form-grid" onSubmit={saveRecipe}>
              <div className="recipe-heading">
                <div>
                  <b>{t("Ingredients")}</b>
                  <small>
                    {" "}
                    {t(
                      "Quantity is entered in each ingredient's base unit.",
                    )}{" "}
                    {t("Recipe quantities are for one selling unit: {unit}.", {
                      unit: t(recipeProduct.saleUnit ?? "piece"),
                    })}
                  </small>
                </div>
                <button
                  type="button"
                  onClick={addRecipeRow}
                  disabled={recipeLoading}
                >
                  <Plus size={16} aria-hidden="true" />
                  {t("Add ingredient")}
                </button>
              </div>
              {recipeLoading ? (
                <p className="muted">{t("Loading recipe…")}</p>
              ) : (
                <div className="recipe-rows">
                  {recipeRows.map((row) => {
                    const item = stock.find(
                      (candidate) => candidate.id === row.inventoryItemId,
                    );
                    return (
                      <div className="recipe-row" key={row.key}>
                        <label>
                          {t("Ingredient")}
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
                                {name(ingredient)}
                                {ingredient.active ? "" : ` (${t("inactive")})`}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {t("Quantity ({unit})", {
                            unit: item?.baseUnit ?? t("base unit"),
                          })}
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
                          aria-label={t("Remove {name}", {
                            name: item ? name(item) : t("Ingredient"),
                          })}
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                  {!recipeRows.length && (
                    <div className="empty recipe-empty">
                      <b>{t("No ingredients")}</b>
                      <span>
                        {t("This product will not deduct inventory.")}
                      </span>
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
                  {t("Cancel")}
                </button>
                <button
                  className="primary"
                  disabled={recipeLoading || recipeSaving}
                >
                  <Save size={17} aria-hidden="true" />
                  {t(recipeSaving ? "Saving…" : "Save recipe")}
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
  wide = false,
}: {
  title: string;
  onCancel: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="modal-backdrop">
      <section className={`modal ${wide ? "modal-wide" : ""}`}>
        <header>
          <h2>{title}</h2>
          <button
            className="icon-button"
            onClick={onCancel}
            aria-label={t("Close")}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
