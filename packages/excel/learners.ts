import ExcelJS from "exceljs";
import { toBuffer } from "./common";

/** Excel course-file sheets of the learner analysis (spec 4.10): analysis per exam, slow and fast lists, summary, URA, distribution, overall. */
export type LExamRow = { regNo: string; name: string; arrears: number; original: number | null; retest: number | null; performance: string; category: string; beforeCategory: string; beforePerformance: string };
export type LearnerBook = {
  dept: string; courseCode: string; courseName: string; classLine: string; faculty: string; hod: string; logo?: Buffer;
  exams: { label: string; maxMarks: number; rows: LExamRow[] }[];
  summary: { label: string; strength: number; slow: number; fast: number; absent: number; noMarks: number; bright: number; slowBefore: number }[];
  university: { rows: { regNo: string; name: string; arrears: number; grade: string | null; range: string | null; category: string | null }[]; gradeCounts: { grade: string; isFail: boolean; n: number }[]; graded: number; passed: number; highGrades: string[] } | null;
  distribution: { label: string; buckets: Record<string, number> }[];
  buckets: string[];
  overall: { regNo: string; name: string; perExam: string[]; out40: number | null; grade: string | null; arrears: number }[];
  limits: { fast: number; bright: number; weak: number };
};

const logoIds = new WeakMap<ExcelJS.Workbook, number>();
const thin = { style: "thin", color: { argb: "FF000000" } } as const;
const box = { top: thin, left: thin, bottom: thin, right: thin };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
const mark = (v: number | null, max: number) => (v === null ? "" : Math.round(((v / 100) * max) * 10) / 10);

/** A sheet that starts with the college logo, the department, course and class lines and a title. Returns the first free row. */
function start(wb: ExcelJS.Workbook, b: LearnerBook, name: string, title: string, cols: { header: string; width: number }[]) {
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
function put(ws: ExcelJS.Worksheet, rowNo: number, values: (string | number | null)[], center: number[] = []) {
  const r = ws.getRow(rowNo);
  values.forEach((v, i) => { const c = r.getCell(i + 1); c.value = v === null ? "" : v; c.border = box; if (center.includes(i)) c.alignment = { horizontal: "center" }; });
}
/** Faculty In-Charge on the left, HOD on the right. */
function sign(ws: ExcelJS.Worksheet, rowNo: number, ncols: number, b: LearnerBook) {
  const r = ws.getRow(rowNo + 2);
  r.getCell(1).value = `Faculty In-Charge (${b.faculty})`;
  r.getCell(1).font = { bold: true };
  const last = r.getCell(ncols);
  last.value = b.hod;
  last.font = { bold: true };
  last.alignment = { horizontal: "right" };
}

export async function buildLearnerBook(b: LearnerBook): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "CO-PO Attainment";

  // 1. Summary (the SL FL Chart sheet)
  {
    const labels = [...b.summary.map((s) => s.label), ...(b.university ? ["University"] : [])];
    const { ws, next, ncols } = start(wb, b, "Summary", "SLOW LEARNERS & FAST LEARNERS ANALYSIS", [{ header: "Description", width: 34 }, ...labels.map((l) => ({ header: l, width: 14 }))]);
    const u = b.university;
    const uSlow = u ? u.rows.filter((r) => r.category === "Slow Learner").length : 0;
    const uFast = u ? u.rows.filter((r) => r.category === "Fast Learner").length : 0;
    const uHigh = u ? u.rows.filter((r) => r.grade && u.highGrades.includes(r.grade)).length : 0;
    const strength = u ? u.rows.length : 0;
    const lines: [string, (number | string | null)[], (number | string | null)[]][] = [
      ["Class Strength", b.summary.map((s) => s.strength), [strength]],
      ["Slow Learners", b.summary.map((s) => s.slow), [uSlow]],
      ["Fast Learners", b.summary.map((s) => s.fast), [uFast]],
      ["Absent", b.summary.map((s) => s.absent), ["-"]],
      ["Slow Learners %", b.summary.map((s) => pct(s.slow, s.strength)), [pct(uSlow, strength)]],
      ["High performers (Bright / top grades)", b.summary.map((s) => s.bright), [uHigh]],
      ["Slow Learners before retest", b.summary.map((s) => s.slowBefore), ["-"]],
    ];
    lines.forEach(([d, v, uv], i) => put(ws, next + i, [d, ...v, ...(u ? uv : [])], Array.from({ length: ncols - 1 }, (_, k) => k + 1)));
    sign(ws, next + lines.length, ncols, b);
  }

  // 2. Per exam: analysis, slow list, fast list
  for (const e of b.exams) {
    {
      const cols = [{ header: "Sl.no", width: 7 }, { header: "Register Number", width: 18 }, { header: "Name of the Students", width: 32 }, { header: "No. of Arrears", width: 10 }, { header: `${e.label} Marks-${e.maxMarks}`, width: 12 }, { header: "Retest Marks", width: 10 }, { header: "Performance", width: 13 }, { header: "Category (Slow Learner / Fast Learner)", width: 22 }];
      const { ws, next, ncols } = start(wb, b, `${e.label} Analysis`, `SLOW LEARNERS FAST LEARNERS ANALYSIS - ${e.label.toUpperCase()}`, cols);
      e.rows.forEach((r, i) => put(ws, next + i, [i + 1, r.regNo, r.name, r.arrears || "-", r.original === null ? (r.category === "Absent" ? "A" : "") : mark(r.original, e.maxMarks), mark(r.retest, e.maxMarks), r.performance, r.category], [0, 3, 4, 5]));
      ws.getRow(next + e.rows.length + 1).getCell(1).value = `Fast learner: ${b.limits.fast}% and above. Performance: above ${b.limits.bright}% Bright, ${b.limits.weak}% to ${b.limits.bright}% Average, below ${b.limits.weak}% Weak. A retest mark replaces the original mark in Performance and Category.`;
      sign(ws, next + e.rows.length + 1, ncols, b);
    }
    for (const kind of ["Slow", "Fast"] as const) {
      const want = kind === "Slow" ? "Slow Learner" : "Fast Learner";
      const list = e.rows.filter((r) => r.beforeCategory === want);
      const cols = [{ header: "Sl.no", width: 7 }, { header: "Register Number", width: 18 }, { header: "Name of the Students", width: 32 }, { header: "No. of Arrears", width: 10 }, { header: `${e.label} Marks-${e.maxMarks}`, width: 12 }, { header: "Performance", width: 13 }, ...(kind === "Slow" ? [{ header: "Retest Marks", width: 12 }] : [])];
      const { ws, next, ncols } = start(wb, b, `${e.label} ${kind === "Slow" ? "SL" : "FL"}`, `${e.label.toUpperCase()} ${kind.toUpperCase()} LEARNERS (by the mark in the test)`, cols);
      list.forEach((r, i) => put(ws, next + i, [i + 1, r.regNo, r.name, r.arrears || "-", mark(r.original, e.maxMarks), r.beforePerformance, ...(kind === "Slow" ? [mark(r.retest, e.maxMarks)] : [])], [0, 3, 4, 6]));
      sign(ws, next + list.length, ncols, b);
    }
  }

  // 3. University result and URA
  if (b.university) {
    const u = b.university;
    {
      const { ws, next, ncols } = start(wb, b, "University", "UNIVERSITY RESULT", [{ header: "Sl.no", width: 7 }, { header: "Register Number", width: 18 }, { header: "Name of the Students", width: 32 }, { header: "No. of Arrears", width: 10 }, { header: "Grade", width: 9 }, { header: "Mark range", width: 16 }, { header: "Category", width: 16 }]);
      u.rows.forEach((r, i) => put(ws, next + i, [i + 1, r.regNo, r.name, r.arrears || "-", r.grade ?? "Pending", r.range ?? "-", r.category ?? "-"], [0, 3, 4]));
      sign(ws, next + u.rows.length, ncols, b);
    }
    {
      const { ws, next, ncols } = start(wb, b, "URA", "UNIVERSITY RESULT ANALYSIS (GRADE-WISE)", [{ header: "Grade", width: 12 }, { header: "No. of students", width: 16 }, { header: "Percentage", width: 14 }]);
      u.gradeCounts.forEach((g, i) => put(ws, next + i, [g.grade, g.n, pct(g.n, u.graded)], [0, 1, 2]));
      const t = next + u.gradeCounts.length;
      put(ws, t, ["Total", u.graded, u.graded ? 100 : null], [0, 1, 2]);
      put(ws, t + 1, ["Pass %", u.passed, pct(u.passed, u.graded)], [0, 1, 2]);
      sign(ws, t + 1, ncols, b);
    }
  }

  // 4. Mark distribution
  if (b.distribution.length) {
    const { ws, next, ncols } = start(wb, b, "Mark Distribution", "MARK DISTRIBUTION (number of students in each range)", [{ header: "Marks range", width: 16 }, ...b.distribution.map((d) => ({ header: d.label, width: 14 }))]);
    b.buckets.forEach((k, i) => put(ws, next + i, [k, ...b.distribution.map((d) => d.buckets[k] ?? 0)], b.distribution.map((_, j) => j + 1)));
    sign(ws, next + b.buckets.length, ncols, b);
  }

  // 5. Overall
  {
    const { ws, next, ncols } = start(wb, b, "Overall", "OVERALL MARKS", [{ header: "Sl.no", width: 7 }, { header: "Register Number", width: 18 }, { header: "Name of the Students", width: 32 }, ...b.exams.map((e) => ({ header: `${e.label} (original / retest)`, width: 16 })), { header: "Internal marks (/40)", width: 14 }, { header: "University grade", width: 12 }, { header: "No. of Arrears", width: 10 }]);
    b.overall.forEach((r, i) => put(ws, next + i, [i + 1, r.regNo, r.name, ...r.perExam, r.out40, r.grade ?? "Pending", r.arrears || "-"], Array.from({ length: ncols }, (_, k) => k).filter((k) => k !== 1 && k !== 2)));
    sign(ws, next + b.overall.length, ncols, b);
  }
  return toBuffer(wb);
}
