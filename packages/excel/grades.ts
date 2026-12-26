import ExcelJS from "exceljs";
import { readRows, toBuffer, type RowError } from "./common";

export type GradeRow = { row: number; regNo: string; grade: string };
export type GradePreview = { rows: GradeRow[]; errors: RowError[] };

const isHeader = (c: string[]) => /reg/i.test(c[0] ?? "") && /grade/i.test(c[c.length > 2 ? 2 : 1] ?? "");

/** Reads "Register Number, Grade" (a Name column in between is allowed). Every register number must be in the course. */
export async function parseGradeFile(buf: Buffer, filename: string, regNos: string[], grades: string[]): Promise<GradePreview> {
  const known = new Map(regNos.map((r) => [r.trim().toUpperCase(), r]));
  const valid = new Map(grades.map((g) => [g.toUpperCase(), g]));
  const rows: GradeRow[] = [];
  const errors: RowError[] = [];
  const seen = new Map<string, number>();
  for (const { rowNumber, cells } of await readRows(buf, filename)) {
    if (isHeader(cells)) continue;
    const regNo = (cells[0] ?? "").trim();
    const g = (cells[cells.length > 2 ? 2 : 1] ?? "").trim();
    if (!regNo && !g) continue;
    const key = regNo.toUpperCase();
    if (!known.has(key)) { errors.push({ row: rowNumber, message: `${regNo || "(empty)"} is not in this course's student list.` }); continue; }
    if (seen.has(key)) { errors.push({ row: rowNumber, message: `${regNo} appears twice (also in row ${seen.get(key)}).` }); continue; }
    seen.set(key, rowNumber);
    if (!g) continue; // blank grade = still pending
    const grade = valid.get(g.toUpperCase());
    if (!grade) { errors.push({ row: rowNumber, message: `"${g}" is not a grade of this regulation (use ${grades.join(", ")}).` }); continue; }
    rows.push({ row: rowNumber, regNo: known.get(key)!, grade });
  }
  return { rows, errors };
}

export async function gradeTemplate(students: { regNo: string; name: string }[], courseCode: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`${courseCode} grades`.slice(0, 31));
  ws.addRow(["Register Number", "Name", "Grade"]);
  for (const s of students) ws.addRow([s.regNo, s.name, ""]);
  ws.getRow(1).font = { bold: true };
  ws.columns = [{ width: 20 }, { width: 32 }, { width: 12 }];
  ws.getColumn(1).numFmt = "@";
  return toBuffer(wb);
}
