import ExcelJS from "exceljs";
import { toBuffer } from "./common";
import { box, mark, pct, put, sign, start } from "./sheet";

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
