import { translate } from "./i18n";

export const formatIQD = (value: number) =>
  `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value)} ${translate("IQD")}`;
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
