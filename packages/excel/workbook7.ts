import ExcelJS from "exceljs";
import { toBuffer } from "./common";
import { box, put, sign, start, type Head } from "./sheet";

/** The 7-step workbook (spec 7.1). Every cell is a plain value; the app is the source of truth. */
export type Counts = { n5: number; n4: number; n3: number; n2: number; n1: number };
export type Book7 = Head & {
  details: [string, string][];
  cos: { code: string; text: string; kl: string }[];
  columns: string[]; // PO and PSO codes
  matrix: Record<string, Record<string, number | null | undefined>>;
  levels: { l3: number; l2: number; l1: number; studentCoPct: number; poTargetPct: number; coTargetPct: number | null };
  exams: {
    label: string; maxMarks: number;
    cols: { label: string; sub: string; max: number; co: string }[];
    students: { regNo: string; name: string; absent: boolean; cells: (number | null)[]; total: number | null; coPct: Record<string, number | null> }[];
    perCo: { co: string; eligible: number; above: number; pct: number | null; level: number | null }[];
  }[];
  survey: { co: string; questions: { text: string; counts: Counts; total: number; pct: number | null }[]; pct: number | null; level: number | null }[];
  see: { cutGrade: string; rows: { regNo: string; name: string; grade: string | null; counted: string }[]; gradeTable: { grade: string; range: string; points: number | null; fail: boolean }[]; graded: number; above: number; pct: number | null; level: number | null } | null;
  attainment: { code: string; text: string; internal: number | null; survey: number | null; directInternal: number | null; see: number | null; overall: number | null; avgMapping: number | null; target: number | null; attained: boolean | null; provisional: boolean }[];
  po: { code: string; computation: Record<string, number>; directPO: number | null; maxPO: number | null; target: number | null; attained: boolean | null }[];
  seeWeight: number;
};

const L = (v: number | null) => (v === null ? "No data" : v);
const r2 = (v: number | null) => (v === null ? "" : Math.round(v * 100) / 100);
const yn = (v: boolean | null) => (v === null ? "Not scored" : v ? "Attained" : "Not attained");
const sub = (ws: ExcelJS.Worksheet, row: number, text: string, ncols: number) => {
  const c = ws.getRow(row).getCell(1);
  c.value = text; c.font = { bold: true };
  ws.mergeCells(row, 1, row, ncols);
};

export async function buildWorkbook7(b: Book7): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "CO-PO Attainment";
  const lv = b.levels;
  const levelTable = (ws: ExcelJS.Worksheet, row: number, what: string) => {
    ["Level", `${what}`, "Description"].forEach((h, i) => { const c = ws.getRow(row).getCell(i + 1); c.value = h; c.font = { bold: true }; c.border = box; });
    put(ws, row + 1, [3, `${lv.l3}% and above`, "High"]);
    put(ws, row + 2, [2, `${lv.l2}% to below ${lv.l3}%`, "Medium"]);
    put(ws, row + 3, [1, `${lv.l1}% to below ${lv.l2}%`, "Low"]);
    put(ws, row + 4, [0, `below ${lv.l1}%`, "Not attained"]);
    return row + 5;
  };

  // 1. CO-PO mapping matrix
  {
    const cols = [{ header: "CO", width: 8 }, { header: "Course outcome", width: 60 }, { header: "K level", width: 9 }, ...b.columns.map((c) => ({ header: c, width: 7 }))];
    const { ws, next, ncols } = start(wb, b, "1 CO-PO Mapping", "CO-PO MAPPING MATRIX", cols);
    b.details.forEach(([k, v], i) => { put(ws, next + i, [k, v]); ws.mergeCells(next + i, 2, next + i, ncols); });
    const top = next + b.details.length + 1;
    cols.forEach((c, i) => { const cell = ws.getRow(top).getCell(i + 1); cell.value = c.header; cell.font = { bold: true }; cell.border = box; cell.alignment = { horizontal: "center" }; });
    b.cos.forEach((c, i) => put(ws, top + 1 + i, [c.code, c.text, c.kl, ...b.columns.map((p) => b.matrix[c.code]?.[p] ?? "-")], [0, 2, ...b.columns.map((_, k) => k + 3)]));
    const avg = top + 1 + b.cos.length;
    put(ws, avg, ["Average", "", "", ...b.columns.map((p) => { const v = b.cos.map((c) => b.matrix[c.code]?.[p]).filter((x): x is number => typeof x === "number"); return v.length ? Math.round((v.reduce((a, c) => a + c, 0) / v.length) * 100) / 100 : "-"; })], b.columns.map((_, k) => k + 3));
    ws.getRow(avg + 2).getCell(1).value = "Correlation levels: 3 = Substantial (High), 2 = Moderate (Medium), 1 = Slight (Low), - = No correlation.";
    sign(ws, avg + 2, ncols, b);
  }

  // 2. Internal CO attainment
  {
    const wide = Math.max(8, ...b.exams.map((e) => 3 + e.cols.length + b.cos.length + 1));
    const { ws, next } = start(wb, b, "2 Internal CO Attainment", "INTERNAL CO ATTAINMENT", [{ header: "Sl.no", width: 7 }, { header: "Register Number", width: 18 }, { header: "Name of the Students", width: 30 }, ...Array.from({ length: wide - 3 }, () => ({ header: "", width: 7 }))]);
    ws.getRow(next - 1).eachCell((c) => { c.value = undefined; c.border = {}; c.fill = { type: "pattern", pattern: "none" }; });
    let row = next;
    if (!b.exams.length) { ws.getRow(row).getCell(1).value = "No exam with question-wise marks has been entered yet."; row += 2; }
    for (const e of b.exams) {
      sub(ws, row, `${e.label}  (maximum ${e.maxMarks} marks)`, wide); row++;
      const head = ["Sl.no", "Register Number", "Name", ...e.cols.map((c) => c.label), "Total", ...b.cos.map((c) => `${c.code} %`)];
      put(ws, row, head, head.map((_, i) => i)); ws.getRow(row).font = { bold: true }; row++;
      put(ws, row, ["", "", "CO", ...e.cols.map((c) => c.co), "", ...b.cos.map(() => "")], head.map((_, i) => i)); row++;
      put(ws, row, ["", "", "Maximum", ...e.cols.map((c) => c.max), e.maxMarks, ...b.cos.map(() => "")], head.map((_, i) => i)); row++;
      e.students.forEach((s, i) => { put(ws, row, [i + 1, s.regNo, s.name, ...(s.absent ? e.cols.map(() => "A") : e.cols.map((_, k) => s.cells[k])), s.absent ? "A" : s.total, ...b.cos.map((c) => (s.absent ? "A" : r2(s.coPct[c.code] ?? null)))], head.map((_, k) => k).filter((k) => k !== 1 && k !== 2)); row++; });
      row++;
      put(ws, row, ["CO", "Students counted", "Reached the CO target", "Class %", "Level"]); ws.getRow(row).font = { bold: true }; row++;
      e.perCo.forEach((p) => { put(ws, row, [p.co, p.eligible, p.above, p.pct === null ? "" : Math.round(p.pct * 10) / 10, L(p.level)], [0, 1, 2, 3, 4]); row++; });
      row += 2;
    }
    ws.getRow(row).getCell(1).value = `A student reaches a CO when the marks in that CO are ${lv.studentCoPct}% or more of its maximum. Class level: ${lv.l3}% and above = 3, ${lv.l2}% = 2, ${lv.l1}% = 1.`;
    sign(ws, row, 8, b);
  }

  // 3. Course end survey
  {
    const { ws, next, ncols } = start(wb, b, "3 Course End Survey", "COURSE END SURVEY", [{ header: "CO", width: 8 }, { header: "Question", width: 56 }, { header: "Very high (5)", width: 11 }, { header: "High (4)", width: 9 }, { header: "Average (3)", width: 11 }, { header: "Below average (2)", width: 13 }, { header: "Low (1)", width: 9 }, { header: "Samples", width: 9 }, { header: "Question %", width: 11 }, { header: "CO %", width: 9 }, { header: "CO level", width: 9 }]);
    let row = next;
    for (const c of b.survey) {
      if (!c.questions.length) { put(ws, row, [c.co, "No survey question", "", "", "", "", "", "", "", "", L(c.level)], [0]); row++; continue; }
      c.questions.forEach((q, i) => { put(ws, row, [i === 0 ? c.co : "", q.text, q.counts.n5, q.counts.n4, q.counts.n3, q.counts.n2, q.counts.n1, q.total, q.pct === null ? "" : Math.round(q.pct * 10) / 10, i === 0 ? (c.pct === null ? "" : Math.round(c.pct * 10) / 10) : "", i === 0 ? L(c.level) : ""], [0, 2, 3, 4, 5, 6, 7, 8, 9, 10]); row++; });
    }
    row += 1;
    ws.getRow(row).getCell(1).value = "Question % = (5 x very high + 4 x high + 3 x average + 2 x below average + 1 x low) / (5 x samples). Survey answers are anonymous; only counts are shown.";
    levelTable(ws, row + 2, "Survey / class %");
    sign(ws, row + 8, ncols, b);
  }

  // 4. Semester end exam
  {
    const { ws, next, ncols } = start(wb, b, "4 Semester End Exam", "SEMESTER END EXAM ATTAINMENT", [{ header: "Sl.no", width: 7 }, { header: "Register Number", width: 18 }, { header: "Name of the Students", width: 30 }, { header: "Grade", width: 9 }, { header: `Counted (grade ${b.see?.cutGrade ?? "B"} or above)`, width: 22 }]);
    let row = next;
    if (!b.see) { ws.getRow(row).getCell(1).value = "University grades have not been entered yet."; sign(ws, row, ncols, b); }
    else {
      b.see.rows.forEach((r, i) => { put(ws, row, [i + 1, r.regNo, r.name, r.grade ?? "Pending", r.counted], [0, 3, 4]); row++; });
      row++;
      put(ws, row, ["", "Students with a grade", b.see.graded]); put(ws, row + 1, ["", `Grade ${b.see.cutGrade} or above`, b.see.above]); put(ws, row + 2, ["", "Class %", b.see.pct === null ? "" : Math.round(b.see.pct * 10) / 10]); put(ws, row + 3, ["", "Attainment level", L(b.see.level)]);
      row += 5;
      put(ws, row, ["Grade", "Mark range", "Grade point", "Result"]); ws.getRow(row).font = { bold: true }; row++;
      b.see.gradeTable.forEach((g) => { put(ws, row, [g.grade, g.range, g.points ?? "", g.fail ? "Fail" : "Pass"], [0, 2, 3]); row++; });
      sign(ws, row, ncols, b);
    }
  }

  // 5. CO attainment
  {
    const { ws, next, ncols } = start(wb, b, "5 CO Attainment", "CO ATTAINMENT", [{ header: "CO", width: 8 }, { header: "Course outcome", width: 50 }, { header: "Internal", width: 9 }, { header: "Survey", width: 9 }, { header: `Direct internal (80:20)`, width: 14 }, { header: "Semester end", width: 11 }, { header: `Overall (${Math.round((1 - b.seeWeight) * 100)}:${Math.round(b.seeWeight * 100)})`, width: 12 }, { header: "Average mapping", width: 10 }, { header: lv.coTargetPct ? `Target (${lv.coTargetPct}%)` : "Target", width: 10 }, { header: "Result", width: 13 }]);
    b.attainment.forEach((a, i) => put(ws, next + i, [a.code, a.text, L(a.internal), L(a.survey), r2(a.directInternal), L(a.see), r2(a.overall) === "" ? "No data" : r2(a.overall), r2(a.avgMapping), a.target === null ? "No target" : r2(a.target), yn(a.attained)], [0, 2, 3, 4, 5, 6, 7, 8, 9]));
    const end = next + b.attainment.length;
    if (b.attainment.some((a) => a.provisional)) ws.getRow(end + 1).getCell(1).value = "Provisional: the survey or the semester end result is not complete, so these values may change.";
    sign(ws, end + 1, ncols, b);
  }

  // 6. PO computation matrix
  {
    const cols = [{ header: "PO / PSO", width: 10 }, ...b.cos.map((c) => ({ header: c.code, width: 8 })), { header: "Direct", width: 9 }];
    const { ws, next, ncols } = start(wb, b, "6 PO-CO Computation", "PO-CO COMPUTATION MATRIX (CO attainment x mapping / 3)", cols);
    b.po.forEach((p, i) => put(ws, next + i, [p.code, ...b.cos.map((c) => (p.computation[c.code] === undefined ? "-" : r2(p.computation[c.code]))), r2(p.directPO)], cols.map((_, k) => k)));
    sign(ws, next + b.po.length, ncols, b);
  }

  // 7. PO attainment
  {
    const { ws, next, ncols } = start(wb, b, "7 PO Attainment", "PO ATTAINMENT", [{ header: "PO / PSO", width: 10 }, { header: "Maximum", width: 11 }, { header: `Target (${lv.poTargetPct}%)`, width: 12 }, { header: "Direct attainment", width: 15 }, { header: "Result", width: 14 }]);
    b.po.forEach((p, i) => put(ws, next + i, [p.code, r2(p.maxPO) === "" ? "-" : r2(p.maxPO), r2(p.target) === "" ? "-" : r2(p.target), r2(p.directPO) === "" ? "-" : r2(p.directPO), yn(p.attained)], [0, 1, 2, 3, 4]));
    ws.getRow(next + b.po.length + 1).getCell(1).value = `Target = ${lv.poTargetPct}% of the maximum mapping level of that PO / PSO. A PO is attained when its direct attainment is at or above the target.`;
    sign(ws, next + b.po.length + 1, ncols, b);
  }
  return toBuffer(wb);
}
