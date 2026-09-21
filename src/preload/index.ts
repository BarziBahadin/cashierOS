import { contextBridge, ipcRenderer } from "electron";
import type { CashierApi } from "../shared/domain";

const api: CashierApi = {
  bootstrap: () => ipcRenderer.invoke("bootstrap"),
  setup: (input) => ipcRenderer.invoke("setup", input),
  login: (input) => ipcRenderer.invoke("login", input),
  logout: (token) => ipcRenderer.invoke("logout", token),
  menu: (token) => ipcRenderer.invoke("menu", token),
  adminMenu: (token) => ipcRenderer.invoke("adminMenu", token),
  saveCategory: (token, input) =>
    ipcRenderer.invoke("saveCategory", token, input),
  saveProduct: (token, input) =>
    ipcRenderer.invoke("saveProduct", token, input),
  currentShift: (token) => ipcRenderer.invoke("currentShift", token),
  openShift: (token, opening) =>
    ipcRenderer.invoke("openShift", token, opening),
  quote: (token, items) => ipcRenderer.invoke("quote", token, items),
  completeSale: (token, input) =>
    ipcRenderer.invoke("completeSale", token, input),
  logInteraction: (token, input) =>
    ipcRenderer.invoke("logInteraction", token, input),
  dashboard: (token) => ipcRenderer.invoke("dashboard", token),
  orders: (token, range) => ipcRenderer.invoke("orders", token, range),
  inventory: (token) => ipcRenderer.invoke("inventory", token),
  movements: (token) => ipcRenderer.invoke("movements", token),
  saveInventory: (token, input) =>
    ipcRenderer.invoke("saveInventory", token, input),
  deleteInventory: (token, itemId) =>
    ipcRenderer.invoke("deleteInventory", token, itemId),
  adjustInventory: (token, input) =>
    ipcRenderer.invoke("adjustInventory", token, input),
  purchases: (token) => ipcRenderer.invoke("purchases", token),
  createPurchase: (token, input) =>
    ipcRenderer.invoke("createPurchase", token, input),
  accounting: (token, range) => ipcRenderer.invoke("accounting", token, range),
  createCashEntry: (token, input) =>
    ipcRenderer.invoke("createCashEntry", token, input),
  shifts: (token) => ipcRenderer.invoke("shifts", token),
  shiftCosts: (token, id) => ipcRenderer.invoke("shiftCosts", token, id),
  closeShift: (token, input) => ipcRenderer.invoke("closeShift", token, input),
  users: (token) => ipcRenderer.invoke("users", token),
  saveUser: (token, input) => ipcRenderer.invoke("saveUser", token, input),
  setUserPermission: (token, userId, permission, allowed) =>
    ipcRenderer.invoke("setUserPermission", token, userId, permission, allowed),
  printers: (token) => ipcRenderer.invoke("printers", token),
  savePrinter: (token, input) =>
    ipcRenderer.invoke("savePrinter", token, input),
  deletePrinter: (token, id) => ipcRenderer.invoke("deletePrinter", token, id),
  printJobs: (token) => ipcRenderer.invoke("printJobs", token),
  retryPrintJob: (token, id) => ipcRenderer.invoke("retryPrintJob", token, id),
  testPrinter: (token, id) => ipcRenderer.invoke("testPrinter", token, id),
  logs: (token, type) => ipcRenderer.invoke("logs", token, type),
  getSettings: (token) => ipcRenderer.invoke("getSettings", token),
  updateSetting: (token, key, value) =>
    ipcRenderer.invoke("updateSetting", token, key, value),
  report: (token, range) => ipcRenderer.invoke("report", token, range),
  exportReport: (token, input) =>
    ipcRenderer.invoke("exportReport", token, input),
  backups: (token) => ipcRenderer.invoke("backups", token),
  createBackup: (token) => ipcRenderer.invoke("createBackup", token),
  createUsbBackup: (token) => ipcRenderer.invoke("createUsbBackup", token),
  recipe: (token, productId) => ipcRenderer.invoke("recipe", token, productId),
  saveRecipe: (token, productId, items) =>
    ipcRenderer.invoke("saveRecipe", token, productId, items),
  uploadProductImage: (token, productId, data) =>
    ipcRenderer.invoke("uploadProductImage", token, productId, data),
  removeProductImage: (token, productId) =>
    ipcRenderer.invoke("removeProductImage", token, productId),
  reprintOrder: (token, orderId) =>
    ipcRenderer.invoke("reprintOrder", token, orderId),
  voidOrder: (token, orderId, reason, secret) =>
    ipcRenderer.invoke("voidOrder", token, orderId, reason, secret),
  restoreBackup: (token, adminSecret) =>
    ipcRenderer.invoke("restoreBackup", token, adminSecret),
  resetTransactionalData: (token, adminSecret) =>
    ipcRenderer.invoke("resetTransactionalData", token, adminSecret),
};
try {
  contextBridge.exposeInMainWorld("cashierOS", Object.freeze(api));
  console.log("[cashierOS:preload] API exposed successfully");
} catch (error) {
  console.error("[cashierOS:preload] Failed to expose API", error);
  throw error;
}
