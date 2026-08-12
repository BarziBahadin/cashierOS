import type { CashierApi } from "../shared/domain";
declare global {
  interface Window {
    cashierOS: CashierApi;
  }
}
export {};
