import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { coTemplate, parseCoFile, parseStudentFile, parseStudentText, studentTemplate } from "./index";

async function book(rows: (string | number)[][]) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("S");
  rows.forEach((r) => ws.addRow(r));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("student list", () => {
  it("reads rows, skips the header and blank rows, keeps numeric register numbers whole", async () => {
    const buf = await book([["Register Number", "Name"], [962024205001, "Asha"], [], ["962024205002", "Bala", 2]]);
    const p = await parseStudentFile(buf, "list.xlsx", []);
    expect(p.errors).toEqual([]);
    expect(p.rows.map((r) => [r.regNo, r.name, r.arrears])).toEqual([["962024205001", "Asha", 0], ["962024205002", "Bala", 2]]);
  });
  it("rejects duplicates with row numbers, empty names, and ones already in the course", () => {
    const p = parseStudentText("A1\tAsha\nA2\tBala\na1\tAgain\nA3\t\nA4\tChitra\tx\nOLD\tExisting", ["OLD"]);
    expect(p.rows.map((r) => r.regNo)).toEqual(["A1", "A2"]);
    expect(p.errors.map((e) => e.row)).toEqual([3, 4, 5, 6]);
    expect(p.errors[0].message).toMatch(/twice.*row 1/);
    expect(p.errors[3].message).toMatch(/already in this course/);
  });
  it("accepts comma separated text and a pasted header", () => {
    const p = parseStudentText("Register Number,Name\nR1,Asha\nR2,Bala", []);
    expect(p.rows).toHaveLength(2);
  });
  it("creates a template that reads back as a header only", async () => {
    const p = await parseStudentFile(await studentTemplate(), "t.xlsx", []);
    expect(p.rows).toHaveLength(1); // the example row
  });
  it("refuses other file types", async () => {
    await expect(parseStudentFile(Buffer.from("x"), "list.pdf", [])).rejects.toThrow(/xlsx or .csv/);
  });
});

describe("CO sheet", () => {
  const pos = ["PO1", "PO2", "PO3", "PSO1"];
  it("reads COs and mapping, with - for no correlation", async () => {
    const buf = await book([["CO", "Course outcome", "K-level", "PO1", "PO2", "PSO1", "PO9"], ["CO1", "Explain OOP", "K2", "-", "", 3, 1], ["co2", "Apply C++", "K3", 2, "-", "-", ""]]);
    const p = await parseCoFile(buf, "co.xlsx", pos);
    expect(p.errors).toEqual([]);
    expect(p.unknownColumns).toEqual(["PO9"]);
    expect(p.cos[0]).toEqual({ code: "CO1", text: "Explain OOP", kLevel: "K2", map: { PO1: null, PO2: null, PSO1: 3 } });
    expect(p.cos[1].code).toBe("CO2");
    expect(p.cos[1].map.PO1).toBe(2);
  });
  it("reports a bad mapping value and a repeated CO", async () => {
    const buf = await book([["CO", "Course outcome", "K-level", "PO1"], ["CO1", "a", "K1", 5], ["CO1", "b", "K1", 1]]);
    const p = await parseCoFile(buf, "co.xlsx", pos);
    expect(p.errors.map((e) => e.message).join("|")).toMatch(/not allowed/);
    expect(p.errors.map((e) => e.message).join("|")).toMatch(/twice/);
  });
  it("round trips its own template", async () => {
    const p = await parseCoFile(await coTemplate(pos), "t.xlsx", pos);
    expect(p.errors).toEqual([]);
    expect(p.cos).toHaveLength(1);
  });
});
