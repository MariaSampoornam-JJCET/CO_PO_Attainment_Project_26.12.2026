import ExcelJS from "exceljs";
import { readRows, toBuffer, type RowError } from "./common";

/** One marks column = one sub-part. `key` is the engine's cell key, e.g. "Q21.a.2". */
export type MarksColumn = { key: string; qLabel: string; subLabel: string; max: number; co: string };
export type MarksTemplateStudent = { regNo: string; name: string };

const FIRST_DATA_ROW = 5;
const header = (c: MarksColumn) => `${c.qLabel}.${c.subLabel}`.toLowerCase();

/** Spec 4.5d: rows 1-4 hold question, part, maximum and CO (locked); row 5 onwards one row per student. */
export async function buildMarksTemplate(students: MarksTemplateStudent[], columns: MarksColumn[], title: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Marks");
  const total = columns.length + 3;
  ws.getRow(1).values = ["Register No", "Name", ...columns.map((c) => c.qLabel), "Total"];
  ws.getRow(2).values = ["", "Part", ...columns.map((c) => c.subLabel), ""];
  ws.getRow(3).values = ["", "Maximum", ...columns.map((c) => c.max), 100];
  ws.getRow(4).values = ["", "CO", ...columns.map((c) => c.co), ""];
  students.forEach((s, i) => {
    const r = FIRST_DATA_ROW + i;
    const row = ws.getRow(r);
    row.getCell(1).value = s.regNo;
    row.getCell(2).value = s.name;
    const first = ws.getColumn(3).letter;
    const last = ws.getColumn(total - 1).letter;
    row.getCell(total).value = { formula: `SUM(${first}${r}:${last}${r})` } as any;
  });
  for (let r = 1; r <= 4; r++) ws.getRow(r).font = { bold: true };
  ws.getColumn(1).width = 16;
  ws.getColumn(2).width = 26;
  for (let c = 3; c <= total; c++) ws.getColumn(c).width = 9;
  ws.views = [{ state: "frozen", xSplit: 2, ySplit: 4 }];
  // Lock the header and student columns; the mark cells stay editable.
  for (let r = 1; r <= FIRST_DATA_ROW + students.length - 1; r++)
    for (let c = 1; c <= total; c++) ws.getCell(r, c).protection = { locked: r <= 4 || c <= 2 || c === total };
  await ws.protect("", { selectLockedCells: true, selectUnlockedCells: true, formatColumns: true });
  wb.title = title;
  return toBuffer(wb);
}

export type MarksRow = { row: number; regNo: string; absent: boolean; cells: Record<string, number | null> };
export type MarksPreview = { rows: MarksRow[]; errors: RowError[] };

const MAX_ROWS = 2000;

/** Reads a filled template. Columns are found by their labels, not by position. Nothing is saved here. */
export async function parseMarksFile(buf: Buffer, filename: string, students: { regNo: string }[], columns: MarksColumn[]): Promise<MarksPreview> {
  const raw = await readRows(buf, filename);
  const errors: RowError[] = [];
  const r1 = raw.find((r) => r.rowNumber === 1);
  const r2 = raw.find((r) => r.rowNumber === 2);
  if (!r1 || !r2) throw new Error("This does not look like the marks template. Download the template again and fill it.");

  const colIndex = new Map<string, number>(); // header label -> column index
  for (let i = 2; i < r1.cells.length; i++) {
    const q = (r1.cells[i] ?? "").trim();
    const p = (r2.cells[i] ?? "").trim();
    if (q && p) colIndex.set(`${q}.${p}`.toLowerCase(), i);
  }
  const totalIdx = r1.cells.findIndex((c) => c.trim().toLowerCase() === "total");
  const missing = columns.filter((c) => !colIndex.has(header(c)));
  if (missing.length) throw new Error(`These columns of the question pattern are missing in the sheet: ${missing.slice(0, 6).map((c) => `${c.qLabel}.${c.subLabel}`).join(", ")}${missing.length > 6 ? ", ..." : ""}. Download the template again, because the pattern may have changed.`);

  const known = new Set(students.map((s) => s.regNo.trim().toUpperCase()));
  const seen = new Map<string, number>();
  const rows: MarksRow[] = [];

  for (const { rowNumber, cells } of raw) {
    if (rowNumber < FIRST_DATA_ROW) continue;
    if (rows.length + errors.length > MAX_ROWS) throw new Error("The sheet has too many rows.");
    const regNo = (cells[0] ?? "").trim();
    if (!regNo) continue;
    const key = regNo.toUpperCase();
    if (!known.has(key)) { errors.push({ row: rowNumber, message: `${regNo} is not in this course's student list.` }); continue; }
    if (seen.has(key)) { errors.push({ row: rowNumber, message: `${regNo} appears twice (also in row ${seen.get(key)}).` }); continue; }
    seen.set(key, rowNumber);

    const absent = totalIdx >= 0 && (cells[totalIdx] ?? "").trim().toUpperCase() === "AB";
    const out: Record<string, number | null> = {};
    let bad = false;
    if (!absent) {
      for (const c of columns) {
        const text = (cells[colIndex.get(header(c))!] ?? "").trim();
        const label = `${c.qLabel.replace(/^Q/, "")}.${c.subLabel}`;
        if (text === "") { out[c.key] = null; continue; }
        const v = Number(text);
        if (!Number.isFinite(v)) { errors.push({ row: rowNumber, message: `${label}: "${text}" is not a number.` }); bad = true; continue; }
        if (v < 0) { errors.push({ row: rowNumber, message: `${label}: marks cannot be negative.` }); bad = true; continue; }
        if (v > c.max) { errors.push({ row: rowNumber, message: `${label}: ${v} exceeds the maximum of ${c.max}.` }); bad = true; continue; }
        if (Math.abs(v * 2 - Math.round(v * 2)) > 1e-9) { errors.push({ row: rowNumber, message: `${label}: use steps of 0.5.` }); bad = true; continue; }
        out[c.key] = v;
      }
    }
    if (!bad) rows.push({ row: rowNumber, regNo, absent, cells: out });
  }
  return { rows, errors };
}
