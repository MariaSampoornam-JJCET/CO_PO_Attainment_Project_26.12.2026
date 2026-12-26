import JSZip from "jszip";
import { MAX_UPLOAD_BYTES } from "./common";

/** One question (or one option of an either/or question) read from a question-paper table. */
export type PaperQuestion = {
  number: number;
  label: "-" | "a" | "b";
  cos: string[]; // "CO3, CO4" gives two
  unit: string; area: string; kl: string; complexity: string;
  marks: number | null;
};
export type PaperPreview = { questions: PaperQuestion[]; warnings: string[] };

const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Rows of cell texts for every table of a .docx file (merged cells appear once). */
export async function docxTables(buf: Buffer): Promise<string[][][]> {
  if (buf.length > MAX_UPLOAD_BYTES) throw new Error("The file is larger than 5 MB.");
  let xml: string | undefined;
  try {
    const zip = await JSZip.loadAsync(buf);
    xml = await zip.file("word/document.xml")?.async("string");
  } catch {
    throw new Error("This is not a Word (.docx) file.");
  }
  if (!xml) throw new Error("This is not a Word (.docx) file.");
  const tables: string[][][] = [];
  for (const t of xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g) ?? []) {
    const rows: string[][] = [];
    for (const r of t.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) ?? []) {
      const cells: string[] = [];
      for (const c of r.match(/<w:tc>[\s\S]*?<\/w:tc>/g) ?? []) {
        const paras = (c.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []).map((p) => decode((p.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g) ?? []).map((x) => x.replace(/<[^>]+>/g, "")).join("")));
        cells.push(paras.join("\n").trim());
      }
      rows.push(cells);
    }
    tables.push(rows);
  }
  return tables;
}

const NO = /^(\d{1,2})\s*[.\s]*\(?\s*([ab])?\s*\)?\.?$/i;
const find = (head: string[], re: RegExp, fallback: number) => { const i = head.findIndex((h) => re.test(h)); return i >= 0 ? i : fallback; };

/** Reads the "Q. No | Questions | Unit | Area | CO Mapping | BT Level | Complexity | Marks" tables of a college question paper. */
export async function parsePaper(buf: Buffer): Promise<PaperPreview> {
  const tables = await docxTables(buf);
  const questions: PaperQuestion[] = [];
  const warnings: string[] = [];
  let col = { unit: 2, area: 3, co: 4, kl: 5, cx: 6, marks: 7 };

  for (const rows of tables) {
    for (const cells of rows) {
      const head = cells.map((c) => c.trim().toLowerCase());
      if (/^q\.?\s*no/.test(head[0] ?? "")) {
        col = { unit: find(head, /^unit/, 2), area: find(head, /^area/, 3), co: find(head, /^co/, 4), kl: find(head, /^(bt|kl|k-?level|knowledge)/, 5), cx: find(head, /^complex/, 6), marks: find(head, /^marks?/, 7) };
        continue;
      }
      const m = NO.exec((cells[0] ?? "").trim());
      if (!m || cells.length < 6) continue;
      const number = Number(m[1]);
      if (number < 1 || number > 25) continue;
      const label = (m[2]?.toLowerCase() as "a" | "b" | undefined) ?? (number >= 21 ? undefined : "-");
      if (!label) { warnings.push(`Question ${number}: could not tell whether it is option (a) or (b).`); continue; }
      const cos = ((cells[col.co] ?? "").match(/CO\s*\d+/gi) ?? []).map((c) => c.replace(/\s+/g, "").toUpperCase());
      const kl = (cells[col.kl] ?? "").match(/(\d)/)?.[1];
      const marks = Number((cells[col.marks] ?? "").replace(/[^\d.]/g, ""));
      questions.push({
        number, label, cos, unit: (cells[col.unit] ?? "").trim(), area: (cells[col.area] ?? "").replace(/\s+/g, " ").trim(),
        kl: kl ? `K${kl}` : "", complexity: (cells[col.cx] ?? "").trim(), marks: Number.isFinite(marks) && marks > 0 ? marks : null,
      });
    }
  }
  if (questions.length === 0) warnings.push("No question table was found. The paper needs a table with the columns Q. No, Questions, Unit, Area, CO Mapping, BT Level, Complexity and Marks.");
  return { questions, warnings };
}
