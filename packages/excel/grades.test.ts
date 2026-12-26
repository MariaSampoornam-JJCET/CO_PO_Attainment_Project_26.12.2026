import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { gradeTemplate, parseGradeFile } from "./grades";

const G = ["S", "A+", "A", "B+", "B", "C+", "C", "U", "SA", "WC"];
async function sheet(rows: string[][]) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("x");
  rows.forEach((r) => ws.addRow(r));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("parseGradeFile", () => {
  it("reads grades, ignores case, leaves blanks pending and reports bad rows", async () => {
    const buf = await sheet([["Register Number", "Name", "Grade"], ["R1", "A", "a+"], ["R2", "B", ""], ["R3", "C", "Z"], ["R9", "D", "B"], ["R1", "A", "B"]]);
    const r = await parseGradeFile(buf, "g.xlsx", ["R1", "R2", "R3"], G);
    expect(r.rows).toEqual([{ row: 2, regNo: "R1", grade: "A+" }]);
    expect(r.errors.map((e) => e.row)).toEqual([4, 5, 6]);
    expect(r.errors[0].message).toMatch(/not a grade/);
    expect(r.errors[1].message).toMatch(/not in this course/);
    expect(r.errors[2].message).toMatch(/twice/);
  });
  it("accepts a two-column sheet and builds a template", async () => {
    const r = await parseGradeFile(await sheet([["Reg No", "Grade"], ["R1", "U"]]), "g.xlsx", ["R1"], G);
    expect(r.rows[0].grade).toBe("U");
    expect((await gradeTemplate([{ regNo: "R1", name: "A" }], "CS25C07")).length).toBeGreaterThan(1000);
  });
});
