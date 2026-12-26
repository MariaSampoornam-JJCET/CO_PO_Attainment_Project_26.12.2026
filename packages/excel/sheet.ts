import ExcelJS from "exceljs";

/** Shared look of every exported sheet: logo, department, course and class lines, title, boxed header row, signature block. */
export type Head = { dept: string; courseCode: string; courseName: string; classLine: string; faculty: string; hod: string; logo?: Buffer };

const logoIds = new WeakMap<ExcelJS.Workbook, number>();
export const thin = { style: "thin", color: { argb: "FF000000" } } as const;
export const box = { top: thin, left: thin, bottom: thin, right: thin };
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
export const mark = (v: number | null, max: number) => (v === null ? "" : Math.round(((v / 100) * max) * 10) / 10);

/** A sheet that starts with the college logo, the department, course and class lines and a title. Returns the first free row. */
export function start(wb: ExcelJS.Workbook, b: Head, name: string, title: string, cols: { header: string; width: number }[]) {
  const ws = wb.addWorksheet(name.slice(0, 31), { pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
  ws.columns = cols.map((c) => ({ width: c.width }));
  let row = 1;
  if (b.logo) {
    const id = logoIds.get(wb) ?? wb.addImage({ buffer: b.logo as unknown as ExcelJS.Buffer, extension: "jpeg" });
    logoIds.set(wb, id); // one copy of the picture in the file, used on every sheet
    ws.addImage(id, { tl: { col: 0, row: 0 }, ext: { width: 420, height: 108 } });
    row = 7;
  }
  const lines = [b.dept.toUpperCase(), `${b.courseCode} - ${b.courseName}`, b.classLine, title];
  lines.forEach((t, i) => {
    const r = ws.getRow(row + i);
    r.getCell(1).value = t;
    ws.mergeCells(row + i, 1, row + i, cols.length);
    r.getCell(1).alignment = { horizontal: "center" };
    r.getCell(1).font = { bold: i !== 1 && i !== 2, size: i === 0 ? 13 : 11 };
  });
  row += lines.length + 1;
  const h = ws.getRow(row);
  cols.forEach((c, i) => { const cell = h.getCell(i + 1); cell.value = c.header; cell.font = { bold: true }; cell.border = box; cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEDEDED" } }; });
  return { ws, next: row + 1, ncols: cols.length };
}
export function put(ws: ExcelJS.Worksheet, rowNo: number, values: (string | number | null)[], center: number[] = []) {
  const r = ws.getRow(rowNo);
  values.forEach((v, i) => { const c = r.getCell(i + 1); c.value = v === null ? "" : v; c.border = box; if (center.includes(i)) c.alignment = { horizontal: "center" }; });
}
/** Faculty In-Charge on the left, HOD on the right. */
export function sign(ws: ExcelJS.Worksheet, rowNo: number, ncols: number, b: Head) {
  const r = ws.getRow(rowNo + 2);
  r.getCell(1).value = `Faculty In-Charge (${b.faculty})`;
  r.getCell(1).font = { bold: true };
  const last = r.getCell(ncols);
  last.value = b.hod;
  last.font = { bold: true };
  last.alignment = { horizontal: "right" };
}

