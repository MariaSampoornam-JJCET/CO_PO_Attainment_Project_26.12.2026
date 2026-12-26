import ExcelJS from "exceljs";
import { readRows, toBuffer, type RowError } from "./common";

export type StudentRow = { row: number; regNo: string; name: string; arrears: number };
export type StudentPreview = { rows: StudentRow[]; errors: RowError[]; skippedBlank: number };

type Raw = { row: number; cells: string[] };

const isHeader = (cells: string[]) => /reg/i.test(cells[0] ?? "") && /(name)/i.test(cells[1] ?? "");

/** Validates raw rows against each other and against register numbers already in the course. */
export function checkStudentRows(raw: Raw[], existingRegNos: Iterable<string>): StudentPreview {
  const seen = new Map<string, number>();
  for (const r of existingRegNos) seen.set(r.trim().toUpperCase(), 0); // row 0 = already in the course
  const rows: StudentRow[] = [];
  const errors: RowError[] = [];
  let skippedBlank = 0;

  for (const { row, cells } of raw) {
    const regNo = (cells[0] ?? "").trim();
    const name = (cells[1] ?? "").trim();
    const arrearsText = (cells[2] ?? "").trim();
    if (!regNo && !name && !arrearsText) {
      skippedBlank++;
      continue;
    }
    if (!regNo) { errors.push({ row, message: "The register number is empty." }); continue; }
    if (!name) { errors.push({ row, message: `Register number ${regNo} has no name.` }); continue; }
    let arrears = 0;
    if (arrearsText) {
      const n = Number(arrearsText);
      if (!Number.isInteger(n) || n < 0) { errors.push({ row, message: `Arrears for ${regNo} must be a whole number such as 0, 1 or 2.` }); continue; }
      arrears = n;
    }
    const key = regNo.toUpperCase();
    if (seen.has(key)) {
      const first = seen.get(key)!;
      errors.push({ row, message: first === 0 ? `${regNo} is already in this course's student list.` : `${regNo} appears twice (also in row ${first}).` });
      continue;
    }
    seen.set(key, row);
    rows.push({ row, regNo, name, arrears });
  }
  return { rows, errors, skippedBlank };
}

export async function parseStudentFile(buf: Buffer, filename: string, existing: Iterable<string>): Promise<StudentPreview> {
  const all = await readRows(buf, filename);
  const raw: Raw[] = all.filter((r) => !isHeader(r.cells)).map((r) => ({ row: r.rowNumber, cells: r.cells }));
  return checkStudentRows(raw, existing);
}

/** Pasted text: one student per line, columns separated by a tab (from Excel) or a comma. */
export function parseStudentText(text: string, existing: Iterable<string>): StudentPreview {
  const raw: Raw[] = text
    .split(/\r?\n/)
    .map((line, i) => ({ row: i + 1, line }))
    .filter(({ line }) => line.trim() !== "")
    .map(({ row, line }) => ({ row, cells: (line.includes("\t") ? line.split("\t") : line.split(",")).map((c) => c.trim()) }))
    .filter((r) => !isHeader(r.cells));
  return checkStudentRows(raw, existing);
}

export async function studentTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Students");
  ws.addRow(["Register Number", "Name", "Arrears (optional)"]);
  ws.addRow(["962024205001", "Example Student", 0]);
  ws.getRow(1).font = { bold: true };
  ws.columns = [{ width: 20 }, { width: 32 }, { width: 20 }];
  ws.getColumn(1).numFmt = "@"; // keep register numbers as text
  return toBuffer(wb);
}
