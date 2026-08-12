import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";

describe("XLSX runtime compatibility", () => {
  it("creates a structured workbook with the patched UUID dependency", async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Orders");
    sheet.columns = [
      { header: "Order", key: "order" },
      { header: "Total", key: "total" },
    ];
    sheet.addRow({ order: 125, total: 19_800 });
    const bytes = await workbook.xlsx.writeBuffer();
    expect(bytes.byteLength).toBeGreaterThan(1000);
  });
});
