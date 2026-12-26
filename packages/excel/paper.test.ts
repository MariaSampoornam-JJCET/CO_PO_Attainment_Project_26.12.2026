import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { parsePaper } from "./paper";

const cell = (t: string) => `<w:tc><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;
const row = (...c: string[]) => `<w:tr>${c.map(cell).join("")}</w:tr>`;
async function docx(rows: string[][]) {
  const zip = new JSZip();
  zip.file("word/document.xml", `<w:document><w:body><w:tbl>${rows.map((r) => row(...r)).join("")}</w:tbl></w:body></w:document>`);
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
}
const head = ["Q. No", "Questions", "Unit", "Area", "CO Mapping", "BT Level", "Complexity", "Marks"];

describe("parsePaper", () => {
  it("reads Part A and either/or rows in the college layout", async () => {
    const r = await parsePaper(await docx([
      head,
      ["1.", "Which feature &amp; more", "I", "Principles of OOP", "CO1", "KL1", "Medium", "1"],
      ["11.", "Write a program", "I", "Control Statements", "CO2", "KL3", "Medium", "3"],
      ["21(a)", "A shopping app", "I", "Constructs", "CO2", "KL3", "High", "12"],
      ["[OR]", "", "", "", "", "", "", ""],
      ["21. b)", "A procedural program", "I", "POP vs OOP", "CO3", "KL4", "High", "12"],
      ["24.a)", "Salaries", "IV", "Polymorphism", "CO4", "KL6", "High", "12"],
    ]));
    expect(r.warnings).toEqual([]);
    expect(r.questions.map((q) => `${q.number}${q.label}`)).toEqual(["1-", "11-", "21a", "21b", "24a"]);
    expect(r.questions[0]).toMatchObject({ cos: ["CO1"], unit: "I", kl: "K1", complexity: "Medium", marks: 1 });
    expect(r.questions[3]).toMatchObject({ cos: ["CO3"], kl: "K4" });
  });
  it("keeps two COs so the app can warn about them", async () => {
    const r = await parsePaper(await docx([head, ["25.a)", "Mart", "IV", "Polymorphism", "CO3, CO4", "KL6", "High", "12"]]));
    expect(r.questions[0].cos).toEqual(["CO3", "CO4"]);
  });
  it("says so when there is no question table, and rejects non-docx files", async () => {
    expect((await parsePaper(await docx([["Course Outcomes", "x"]]))).warnings[0]).toMatch(/No question table/);
    await expect(parsePaper(Buffer.from("hello"))).rejects.toThrow(/not a Word/);
  });
});
