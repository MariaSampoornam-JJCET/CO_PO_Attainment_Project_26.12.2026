import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildWorkbook7, type Book7 } from "./workbook7";

const book: Book7 = {
  dept: "Department of Information Technology", courseCode: "CS25C07", courseName: "Object Oriented Programming", classLine: "Batch : 2026-27   Sem: III   Year: II-A",
  faculty: "Mrs. M. Maria Sampoornam, AP/IT", hod: "HOD/IT", seeWeight: 0.6,
  details: [["Academic year", "2026-27 (ODD)"], ["Regulation", "R2025"]],
  cos: [{ code: "CO1", text: "Explain OOP concepts", kl: "K2" }, { code: "CO2", text: "Use inheritance", kl: "K3" }],
  columns: ["PO1", "PO2", "PSO1"], matrix: { CO1: { PO1: 3, PO2: 2 }, CO2: { PO1: 2, PSO1: 3 } },
  levels: { l3: 60, l2: 50, l1: 45, studentCoPct: 60, poTargetPct: 60, coTargetPct: 80 },
  exams: [{ label: "IAT-2", maxMarks: 100, cols: [{ label: "Q1", sub: "-", max: 1, co: "CO1" }, { label: "Q2", sub: "-", max: 1, co: "CO2" }],
    students: [{ regNo: "R1", name: "A", absent: false, cells: [1, 0], total: 1, coPct: { CO1: 100, CO2: 0 } }, { regNo: "R2", name: "B", absent: true, cells: [], total: null, coPct: {} }],
    perCo: [{ co: "CO1", eligible: 1, above: 1, pct: 100, level: 3 }, { co: "CO2", eligible: 1, above: 0, pct: 0, level: 0 }] }],
  survey: [{ co: "CO1", questions: [{ text: "Q?", counts: { n5: 2, n4: 1, n3: 0, n2: 0, n1: 0 }, total: 3, pct: 93.3 }], pct: 93.3, level: 3 }, { co: "CO2", questions: [], pct: null, level: null }],
  see: { cutGrade: "B", rows: [{ regNo: "R1", name: "A", grade: "A", counted: "Yes" }, { regNo: "R2", name: "B", grade: "U", counted: "No" }], gradeTable: [{ grade: "A", range: "81-90", points: 9, fail: false }, { grade: "U", range: "Fail", points: 0, fail: true }], graded: 2, above: 1, pct: 50, level: 2 },
  attainment: [{ code: "CO1", text: "Explain OOP concepts", internal: 3, survey: 3, directInternal: 3, see: 2, overall: 2.4, avgMapping: 2.5, target: 2, attained: true, provisional: false }, { code: "CO2", text: "Use inheritance", internal: 0, survey: null, directInternal: null, see: 2, overall: null, avgMapping: 2.5, target: 2, attained: null, provisional: true }],
  po: [{ code: "PO1", computation: { CO1: 2.4 }, directPO: 2.4, maxPO: 2.5, target: 1.5, attained: true }, { code: "PO2", computation: {}, directPO: null, maxPO: 2, target: 1.2, attained: null }],
};

describe("buildWorkbook7", () => {
  it("writes the seven steps in order with plain values and a signature block", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buildWorkbook7(book)) as any);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["1 CO-PO Mapping", "2 Internal CO Attainment", "3 Course End Survey", "4 Semester End Exam", "5 CO Attainment", "6 PO-CO Computation", "7 PO Attainment"]);
    const text = (n: string) => { const o: string[] = []; wb.getWorksheet(n)!.eachRow((r) => o.push((r.values as unknown[]).slice(1).join("|"))); return o.join("\n"); };
    for (const ws of wb.worksheets) expect(text(ws.name), ws.name).toContain("Faculty In-Charge (Mrs. M. Maria Sampoornam, AP/IT)");
    expect(text("1 CO-PO Mapping")).toContain("CO1|Explain OOP concepts|K2|3|2|-");
    expect(text("2 Internal CO Attainment")).toContain("2|R2|B|A|A|A|");
    expect(text("2 Internal CO Attainment")).toContain("CO1|1|1|100|3");
    expect(text("3 Course End Survey")).toContain("CO2|No survey question");
    expect(text("5 CO Attainment")).toContain("CO2|Use inheritance|0|No data||2|No data|2.5|2|Not scored");
    expect(text("5 CO Attainment")).toContain("Provisional");
    expect(text("7 PO Attainment")).toContain("PO2|2|1.2|-|Not scored");
  });
});
