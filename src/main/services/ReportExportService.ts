import { dialog } from "electron";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { createWriteStream } from "node:fs";
import type { ReportData } from "../../shared/admin";

const money = (value: number) => new Intl.NumberFormat("en-US").format(value);
export class ReportExportService {
  async export(
    data: ReportData,
    format: "PDF" | "XLSX",
  ): Promise<string | null> {
    const extension = format.toLowerCase();
    const choice = await dialog.showSaveDialog({
      title: `Export ${format} report`,
      defaultPath: `cashierOS-report-${new Date().toISOString().slice(0, 10)}.${extension}`,
      filters: [{ name: format, extensions: [extension] }],
    });
    if (choice.canceled || !choice.filePath) return null;
    if (format === "PDF") await this.pdf(data, choice.filePath);
    else await this.xlsx(data, choice.filePath);
    return choice.filePath;
  }
  private pdf(data: ReportData, path: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 42, size: "A4" }),
        output = createWriteStream(path);
      output.on("finish", resolve);
      output.on("error", reject);
      doc.pipe(output);
      doc.fontSize(22).text("cashierOS Management Report");
      doc
        .moveDown()
        .fontSize(11)
        .text(`Generated: ${new Date().toLocaleString()}`);
      doc
        .moveDown()
        .fontSize(14)
        .text(`Orders: ${data.summary.orders}`)
        .text(`Sales: ${money(data.summary.sales)} IQD`)
        .text(`Service: ${money(data.summary.service)} IQD`)
        .text(`Average order: ${money(data.summary.averageOrder)} IQD`);
      this.section(doc, "Profitability", [
        `Recorded cost of goods: ${money(data.profitability.cost)} IQD`,
        `Expenses: ${money(data.profitability.expenses)} IQD`,
        `Gross profit: ${data.profitability.grossProfit === null ? "Incomplete costs" : money(data.profitability.grossProfit) + " IQD"}`,
        `Net profit: ${data.profitability.netProfit === null ? "Incomplete costs" : money(data.profitability.netProfit) + " IQD"}`,
        `Gross margin: ${data.profitability.margin === null ? "N/A" : data.profitability.margin.toFixed(1) + "%"}`,
        `Return on recorded costs: ${data.profitability.roi === null ? "N/A" : data.profitability.roi.toFixed(1) + "%"}`,
        "Net = sales + service - cost of goods - expenses. Return = net / (cost of goods + expenses).",
      ]);
      this.section(
        doc,
        "Product sales",
        data.products.map(
          (x) =>
            `${x.name}   ${x.quantity} ${x.saleUnit}   Sales ${money(x.sales)} IQD   ${x.missingCosts ? "Incomplete costs" : `Cost ${money(x.cost)} IQD   Profit ${money(x.profit)} IQD`}`,
        ),
      );
      this.section(
        doc,
        "Purchases",
        data.purchases.map(
          (x) =>
            `${x.purchasedAt}   ${x.supplierName ?? "—"}   ${money(x.total)} IQD`,
        ),
      );
      this.section(
        doc,
        "Financial ledger",
        data.financial.map(
          (x) =>
            `${x.createdAt}   ${x.type}   ${money(x.amount)} IQD   ${x.description}`,
        ),
      );
      this.section(
        doc,
        "Inventory movements",
        data.inventory.map(
          (x) => `${x.createdAt}   ${x.item}   ${x.type}   ${x.quantityBase}`,
        ),
      );
      doc.end();
    });
  }
  private section(
    doc: PDFKit.PDFDocument,
    title: string,
    lines: string[],
  ): void {
    doc.moveDown().fontSize(16).text(title);
    doc.moveDown(0.4);
    for (const line of lines) {
      if (doc.y > 740) doc.addPage();
      doc.fontSize(9).text(line);
    }
  }
  private async xlsx(data: ReportData, path: string): Promise<void> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "cashierOS";
    const summary = workbook.addWorksheet("Summary");
    summary.addRows([
      ["Metric", "Value"],
      ["Orders", data.summary.orders],
      ["Sales IQD", data.summary.sales],
      ["Service IQD", data.summary.service],
      ["Average Order IQD", data.summary.averageOrder],
      ["Recorded cost of goods IQD", data.profitability.cost],
      ["Expenses IQD", data.profitability.expenses],
      [
        "Gross profit IQD",
        data.profitability.grossProfit ?? "Incomplete costs",
      ],
      ["Net profit IQD", data.profitability.netProfit ?? "Incomplete costs"],
      ["Gross margin %", data.profitability.margin ?? "N/A"],
      ["Return on recorded costs %", data.profitability.roi ?? "N/A"],
      ["Sale lines missing costs", data.profitability.missingCosts],
      ["Net profit", "Sales + service - cost of goods - expenses"],
      [
        "Return on recorded costs",
        "Net profit / (cost of goods + expenses) x 100",
      ],
    ]);
    const add = (name: string, rows: Record<string, unknown>[]) => {
      const sheet = workbook.addWorksheet(name),
        keys = rows[0] ? Object.keys(rows[0]) : ["No data"];
      sheet.columns = keys.map((key) => ({ header: key, key, width: 22 }));
      if (rows.length) sheet.addRows(rows);
    };
    add("Orders", data.orders as unknown as Record<string, unknown>[]);
    add(
      "Products",
      data.products.map((x) => ({
        ...x,
        cost: x.missingCosts ? "Incomplete costs" : x.cost,
        profit: x.missingCosts ? "Incomplete costs" : x.profit,
      })),
    );
    add("Categories", data.categories as unknown as Record<string, unknown>[]);
    add("Inventory", data.inventory as unknown as Record<string, unknown>[]);
    add("Purchases", data.purchases as unknown as Record<string, unknown>[]);
    add("Cash drawers", data.shifts as unknown as Record<string, unknown>[]);
    add("Financial", data.financial as unknown as Record<string, unknown>[]);
    for (const sheet of workbook.worksheets)
      sheet.getRow(1).font = { bold: true };
    await workbook.xlsx.writeFile(path);
  }
}
