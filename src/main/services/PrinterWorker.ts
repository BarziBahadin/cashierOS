import { BrowserWindow } from "electron";
import { Socket } from "node:net";
import type { Database } from "better-sqlite3";
import { formatReceiptDate } from "../../shared/format";
import { PrintQueueService } from "./PrintQueueService";

type Printer = { connectionType: "TCP" | "WINDOWS"; connectionJson: string };
export class PrinterWorker {
  private timer: NodeJS.Timeout | undefined;
  private running = false;
  constructor(
    private readonly db: Database,
    private readonly queue: PrintQueueService,
  ) {}
  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick(), 1500);
    void this.tick();
  }
  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }
  async test(printerId: string): Promise<void> {
    const printer = this.db
      .prepare(
        "SELECT connection_type connectionType,connection_json connectionJson FROM printers WHERE id=? AND active=1",
      )
      .get(printerId) as Printer | undefined;
    if (!printer) throw new Error("Active printer not found");
    const data = this.ticket({
      orderNumber: 0,
      items: [{ name: "cashierOS TEST PRINT", quantity: 1 }],
      createdAt: new Date().toISOString(),
    });
    if (printer.connectionType === "TCP")
      await this.tcp(printer.connectionJson, data);
    else await this.windows(printer.connectionJson, data);
    const stamp = new Date().toISOString();
    this.db
      .prepare(
        "UPDATE printers SET last_successful_print_at=?,updated_at=? WHERE id=?",
      )
      .run(stamp, stamp, printerId);
  }
  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    let job: ReturnType<PrintQueueService["claim"]> = null;
    try {
      job = this.queue.claim();
      if (!job) return;
      const printer = this.db
        .prepare(
          `SELECT p.connection_type connectionType,p.connection_json connectionJson FROM print_jobs j JOIN printers p ON p.id=j.printer_id WHERE j.id=? AND p.active=1`,
        )
        .get(job.id) as Printer | undefined;
      if (!printer)
        throw new Error("No active printer configured for this destination");
      const payload = JSON.parse(job.payloadJson) as {
        orderNumber: number;
        createdAt?: string;
        items: Array<{
          name: string;
          nameKu?: string | null;
          quantity: number;
        }>;
        total?: number;
      };
      const ticket = this.ticket(payload);
      if (printer.connectionType === "TCP")
        await this.tcp(printer.connectionJson, ticket);
      else await this.windows(printer.connectionJson, ticket);
      this.queue.printed(job.id);
      const stamp = new Date().toISOString();
      this.db
        .prepare(
          "UPDATE printers SET last_successful_print_at=?,updated_at=? WHERE id=(SELECT printer_id FROM print_jobs WHERE id=?)",
        )
        .run(stamp, stamp, job.id);
    } catch (error) {
      if (job) this.queue.failed(job.id, error);
    } finally {
      this.running = false;
    }
  }
  private ticket(payload: {
    orderNumber: number;
    createdAt?: string;
    items: Array<{
      name: string;
      nameKu?: string | null;
      quantity: number;
      saleUnit?: "piece" | "kg";
    }>;
    total?: number;
  }): string {
    const date = payload.createdAt
      ? `\n${formatReceiptDate(payload.createdAt)}`
      : "";
    const lines = payload.items
      .map(
        (item) =>
          `${item.quantity}${item.saleUnit === "kg" ? " kg" : "x"} ${item.name}${item.nameKu ? `\n   ${item.nameKu}` : ""}`,
      )
      .join("\n");
    return `\x1b@\x1ba\x01ORDER #${payload.orderNumber}${date}\n\x1ba\x00${"=".repeat(32)}\n${lines}\n${payload.total !== undefined ? `\nTOTAL ${payload.total} IQD\n` : ""}${"=".repeat(32)}\n\n\n\x1dV\x00`;
  }
  private tcp(json: string, data: string): Promise<void> {
    const config = JSON.parse(json) as { host: string; port?: number };
    if (!config.host) throw new Error("TCP printer host is missing");
    return new Promise((resolve, reject) => {
      const socket = new Socket();
      socket.setTimeout(7000);
      socket.once("error", reject);
      socket.once("timeout", () =>
        socket.destroy(new Error("Printer timeout")),
      );
      socket.connect(config.port ?? 9100, config.host, () =>
        socket.end(Buffer.from(data, "utf8"), resolve),
      );
    });
  }
  private windows(json: string, data: string): Promise<void> {
    const config = JSON.parse(json) as { systemName: string };
    if (!config.systemName) throw new Error("Windows printer name is missing");
    return new Promise((resolve, reject) => {
      const win = new BrowserWindow({
        show: false,
        webPreferences: { sandbox: true },
      });
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:72.1mm 297mm;margin:4mm}body{margin:0;color:#111;font-family:"Segoe UI",Tahoma,Arial,sans-serif;font-kerning:normal;font-feature-settings:"kern" 1,"liga" 1,"calt" 1;text-rendering:optimizeLegibility}pre{margin:0;font:600 18px/1.55 "Segoe UI",Tahoma,Arial,sans-serif;white-space:pre-wrap;unicode-bidi:plaintext}</style></head><body><pre dir="auto">${this.escape(data.replace(/[\x1b\x1d][^\n]?/g, ""))}</pre></body></html>`;
      void win
        .loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
        .then(() =>
          win.webContents.print(
            {
              silent: true,
              deviceName: config.systemName,
              printBackground: false,
              pageSize: { width: 72_100, height: 297_000 },
            },
            (ok, reason) => {
              win.destroy();
              if (ok) resolve();
              else reject(new Error(reason || "Windows print failed"));
            },
          ),
        )
        .catch((error) => {
          win.destroy();
          reject(error);
        });
    });
  }
  private escape(value: string): string {
    return value.replace(
      /[&<>]/g,
      (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[x]!,
    );
  }
}
