import ExcelJS from "exceljs";
import { Readable } from "node:stream";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (spec section 9)

export type RowError = { row: number; message: string };

/** Turns any ExcelJS cell value into trimmed plain text. Whole numbers never get a ".0". */
export function cellText(v: ExcelJS.CellValue | undefined): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return v.trim();
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const o = v as any;
  if (Array.isArray(o.richText)) return o.richText.map((t: any) => t.text).join("").trim();
  if (o.result !== undefined) return cellText(o.result);
  if (o.text !== undefined) return cellText(o.text);
  return "";
}

/** Reads the first sheet of an .xlsx or .csv file into rows of text. Row numbers are 1-based as in Excel. */
export async function readRows(buf: Buffer, filename: string): Promise<{ rowNumber: number; cells: string[] }[]> {
  const lower = filename.toLowerCase();
  if (buf.length > MAX_UPLOAD_BYTES) throw new Error("The file is larger than 5 MB.");
  const wb = new ExcelJS.Workbook();
  let ws: ExcelJS.Worksheet | undefined;
  if (lower.endsWith(".xlsx")) {
    await wb.xlsx.load(buf as any);
    ws = wb.worksheets[0];
  } else if (lower.endsWith(".csv")) {
    ws = await wb.csv.read(Readable.from(buf));
  } else {
    throw new Error("Please upload an .xlsx or .csv file.");
  }
  if (!ws) throw new Error("The file has no sheet.");
  const out: { rowNumber: number; cells: string[] }[] = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const cells: string[] = [];
    for (let c = 1; c <= row.cellCount; c++) cells.push(cellText(row.getCell(c).value));
    out.push({ rowNumber, cells });
  });
  return out;
}

export async function toBuffer(wb: ExcelJS.Workbook): Promise<Buffer> {
  return Buffer.from(await wb.xlsx.writeBuffer());
}
