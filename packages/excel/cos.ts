import ExcelJS from "exceljs";
import { readRows, toBuffer, type RowError } from "./common";

export type CoRow = { code: string; text: string; kLevel: string; map: Record<string, number | null> };
export type CoPreview = { cos: CoRow[]; errors: RowError[]; unknownColumns: string[] };

const PO_HEADER = /^PS?O\s*\d+$/i;
const normCode = (s: string) => s.replace(/\s+/g, "").toUpperCase();

/**
 * Reads a CO sheet: columns CO | Course outcome | K-level | PO1 ... PSO3.
 * A mapping cell is 1, 2, 3, or "-" / empty for no correlation.
 * Columns that are not in `knownPoCodes` are reported, not silently dropped.
 */
export async function parseCoFile(buf: Buffer, filename: string, knownPoCodes: string[]): Promise<CoPreview> {
  const all = await readRows(buf, filename);
  const headerIdx = all.findIndex((r) => /^CO$/i.test(r.cells[0] ?? "") || /course outcome/i.test(r.cells[1] ?? ""));
  if (headerIdx < 0) throw new Error('Could not find the header row. The first column must be titled "CO" (use the template).');
  const header = all[headerIdx].cells.map((h) => h.trim());
  const known = new Set(knownPoCodes.map(normCode));
  const poCols: { idx: number; code: string }[] = [];
  const unknownColumns: string[] = [];
  header.forEach((h, idx) => {
    if (idx < 3 || !h) return;
    if (PO_HEADER.test(h)) {
      const code = normCode(h);
      if (known.has(code)) poCols.push({ idx, code });
      else unknownColumns.push(h);
    }
  });

  const cos: CoRow[] = [];
  const errors: RowError[] = [];
  const seen = new Set<string>();
  for (const { rowNumber, cells } of all.slice(headerIdx + 1)) {
    const code = normCode(cells[0] ?? "");
    if (!code && !(cells[1] ?? "").trim()) continue; // blank row
    if (!/^CO\d+$/.test(code)) { errors.push({ row: rowNumber, message: `"${cells[0] ?? ""}" is not a CO code such as CO1.` }); continue; }
    if (seen.has(code)) { errors.push({ row: rowNumber, message: `${code} appears twice.` }); continue; }
    seen.add(code);
    const map: Record<string, number | null> = {};
    for (const { idx, code: po } of poCols) {
      const t = (cells[idx] ?? "").trim();
      if (t === "" || t === "-" || t === "–" || t === "—") { map[po] = null; continue; }
      const n = Number(t);
      if (![1, 2, 3].includes(n)) { errors.push({ row: rowNumber, message: `${code} / ${po}: "${t}" is not allowed. Use 1, 2, 3 or - .` }); map[po] = null; continue; }
      map[po] = n;
    }
    cos.push({ code, text: (cells[1] ?? "").trim(), kLevel: (cells[2] ?? "").trim(), map });
  }
  if (cos.length === 0 && errors.length === 0) errors.push({ row: headerIdx + 1, message: "No CO rows were found under the header." });
  return { cos, errors, unknownColumns };
}

export async function coTemplate(poCodes: string[], courseLabel = ""): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("CO-PO");
  ws.addRow(["Mapping cells: 1, 2, 3 or - (no correlation). Keep the header row below."]);
  const header = ws.addRow(["CO", "Course outcome", "K-level", ...poCodes]);
  header.font = { bold: true };
  ws.addRow(["CO1", courseLabel ? `${courseLabel}: type the outcome here` : "Type the outcome here", "K2", ...poCodes.map(() => "-")]);
  ws.columns = [{ width: 8 }, { width: 60 }, { width: 10 }, ...poCodes.map(() => ({ width: 7 }))];
  return toBuffer(wb);
}
