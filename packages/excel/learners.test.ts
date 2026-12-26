import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildLearnerBook, type LearnerBook } from "./learners";

const row = (regNo: string, name: string, original: number | null, retest: number | null, cat: string, before: string) => ({ regNo, name, arrears: 0, original, retest, performance: cat === "Slow Learner" ? "Weak" : "Average", category: cat, beforeCategory: before, beforePerformance: before === "Slow Learner" ? "Weak" : "Average" });
const book: LearnerBook = {
  dept: "Department of Information Technology", courseCode: "CS25C07", courseName: "Object Oriented Programming", classLine: "Batch : 2025   Sem: III   Year: II-A",
  faculty: "Mrs. M. Maria Sampoornam, AP/IT", hod: "HOD/IT", limits: { fast: 50, bright: 75, weak: 50 }, buckets: ["0-10", "50-60"],
  exams: [{ label: "IAT-2", maxMarks: 100, rows: [row("R1", "A", 40, 55, "Fast Learner", "Slow Learner"), row("R2", "B", 80, null, "Fast Learner", "Fast Learner"), row("R3", "C", null, null, "Absent", "Absent")] }],
  summary: [{ label: "IAT-2", strength: 3, slow: 0, fast: 2, absent: 1, noMarks: 0, bright: 1, slowBefore: 1 }],
  university: { rows: [{ regNo: "R1", name: "A", arrears: 0, grade: "B", range: "61-65", category: "Fast Learner" }, { regNo: "R2", name: "B", arrears: 0, grade: "U", range: "Fail (below 50)", category: "Slow Learner" }], gradeCounts: [{ grade: "B", isFail: false, n: 1 }, { grade: "U", isFail: true, n: 1 }], graded: 2, passed: 1, highGrades: ["S", "A+", "A"] },
  distribution: [{ label: "IAT-2", buckets: { "0-10": 0, "50-60": 1 } }],
  overall: [{ regNo: "R1", name: "A", perExam: ["40 / 55"], out40: 22, grade: "B", arrears: 0 }],
};

describe("buildLearnerBook", () => {
  it("writes the course-file sheets with a signature block on every sheet", async () => {
    const buf = await buildLearnerBook(book);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as any);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Summary", "IAT-2 Analysis", "IAT-2 SL", "IAT-2 FL", "University", "URA", "Mark Distribution", "Overall"]);
    for (const ws of wb.worksheets) {
      let found = false;
      ws.eachRow((r) => r.eachCell((c) => { if (String(c.value).startsWith("Faculty In-Charge (Mrs. M. Maria")) found = true; }));
      expect(found, ws.name).toBe(true);
    }
    const text = (name: string) => { const out: string[] = []; wb.getWorksheet(name)!.eachRow((r) => out.push((r.values as unknown[]).slice(1).join("|"))); return out.join("\n"); };
    expect(text("IAT-2 SL")).toContain("1|R1|A|-|40|Weak|55"); // slow by the test mark, retest shown
    expect(text("IAT-2 SL")).not.toContain("R2");
    expect(text("IAT-2 Analysis")).toContain("3|R3|C|-|A||"); // absent shows A
    expect(text("Summary")).toContain("Slow Learners before retest|1|-");
    expect(text("URA")).toContain("Pass %|1|50");
  });
});
