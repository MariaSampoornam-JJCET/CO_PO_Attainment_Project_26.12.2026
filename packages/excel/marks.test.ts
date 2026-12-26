import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildMarksTemplate, parseMarksFile, type MarksColumn } from "./marks";

const cols: MarksColumn[] = [
  { key: "Q1.-.1", qLabel: "Q1", subLabel: "1", max: 1, co: "CO1" },
  { key: "Q21.a.1", qLabel: "Q21(a)", subLabel: "1", max: 4, co: "CO2" },
  { key: "Q21.a.2", qLabel: "Q21(a)", subLabel: "2", max: 8, co: "CO2" },
  { key: "Q21.b.1", qLabel: "Q21(b)", subLabel: "1", max: 12, co: "CO3" },
];
const students = [{ regNo: "R1", name: "A" }, { regNo: "R2", name: "B" }, { regNo: "R3", name: "C" }];

async function fill(rows: (string | number | null)[][]) {
  const buf = await buildMarksTemplate(students, cols, "t");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as any);
  const ws = wb.worksheets[0];
  rows.forEach((vals, i) => vals.forEach((v, j) => { if (v !== null) ws.getCell(5 + i, 3 + j).value = v as any; }));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("marks template", () => {
  it("has the four header rows and one row per student", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buildMarksTemplate(students, cols, "t")) as any);
    const ws = wb.worksheets[0];
    expect(ws.getCell(1, 4).value).toBe("Q21(a)");
    expect(ws.getCell(3, 5).value).toBe(8);
    expect(ws.getCell(4, 6).value).toBe("CO3");
    expect(ws.getCell(6, 1).value).toBe("R2");
  });
  it("reads filled marks by header labels", async () => {
    const buf = await fill([[1, 4, 6, null], [0, null, null, 10]]);
    const r = await parseMarksFile(buf, "m.xlsx", students, cols);
    expect(r.errors).toEqual([]);
    expect(r.rows).toHaveLength(3);
    expect(r.rows[0].cells).toEqual({ "Q1.-.1": 1, "Q21.a.1": 4, "Q21.a.2": 6, "Q21.b.1": null });
    expect(r.rows[1].cells["Q21.b.1"]).toBe(10);
  });
  it("lists out-of-range cells with row and column (A8)", async () => {
    const buf = await fill([[1, 5, 6, null]]);
    const r = await parseMarksFile(buf, "m.xlsx", students, cols);
    expect(r.errors).toEqual([{ row: 5, message: "21(a).1: 5 exceeds the maximum of 4." }]);
    expect(r.rows.map((x) => x.regNo)).toEqual(["R2", "R3"]);
  });
  it("AB in Total marks absent; unknown register numbers are rejected", async () => {
    const buf = await buildMarksTemplate([...students, { regNo: "X9", name: "Z" }], cols, "t");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as any);
    wb.worksheets[0].getCell(5, 7).value = "AB";
    const r = await parseMarksFile(Buffer.from(await wb.xlsx.writeBuffer()), "m.xlsx", students, cols);
    expect(r.rows[0].absent).toBe(true);
    expect(r.errors[0].message).toMatch(/X9 is not in this course/);
  });
  it("tells the faculty when a pattern column is missing", async () => {
    const buf = await buildMarksTemplate(students, cols.slice(0, 2), "t");
    await expect(parseMarksFile(buf, "m.xlsx", students, cols)).rejects.toThrow(/missing in the sheet/);
  });
});
