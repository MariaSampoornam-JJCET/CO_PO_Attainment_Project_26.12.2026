/** Question pattern of an exam (spec 3.1 and 4.5a). Pure: no database. */
export type PatternSubPart = { label: string; max: number };
export type PatternOption = {
  label: "-" | "a" | "b";
  co: string | null; // CO code, e.g. "CO2"
  unit: string; area: string; kl: string; complexity: string;
  subParts: PatternSubPart[];
};
export type PatternQuestion = { number: number; part: "A1" | "A3" | "B"; max: number; options: PatternOption[] };
export type Pattern = PatternQuestion[];

const blankOpt = (label: PatternOption["label"], max: number): PatternOption => ({ label, co: null, unit: "", area: "", kl: "", complexity: "", subParts: [{ label: "1", max }] });

/** R2025: 10 x 1, 10 x 3, 5 x 12 (either/or), 100 marks. */
export function r2025Pattern(): Pattern {
  const q: Pattern = [];
  for (let n = 1; n <= 10; n++) q.push({ number: n, part: "A1", max: 1, options: [blankOpt("-", 1)] });
  for (let n = 11; n <= 20; n++) q.push({ number: n, part: "A3", max: 3, options: [blankOpt("-", 3)] });
  for (let n = 21; n <= 25; n++) q.push({ number: n, part: "B", max: 12, options: [blankOpt("a", 12), blankOpt("b", 12)] });
  return q;
}

export const EXAM_TOTAL = 100;
const round = (x: number) => Math.round(x * 1000) / 1000;

export type PatternProblem = { question: number | null; option?: string; message: string };

/** Blocking checks of spec 4.5a. An empty list means the pattern is valid. */
export function validatePattern(p: Pattern, coCodes: string[]): PatternProblem[] {
  const out: PatternProblem[] = [];
  const known = new Set(coCodes);
  let total = 0;
  for (const q of p) {
    total += q.max;
    for (const o of q.options) {
      const name = o.label === "-" ? `Q${q.number}` : `Q${q.number}(${o.label})`;
      if (!o.co) out.push({ question: q.number, option: o.label, message: `${name}: choose a CO.` });
      else if (!known.has(o.co)) out.push({ question: q.number, option: o.label, message: `${name}: ${o.co} is not a CO of this course.` });
      if (o.subParts.length === 0) { out.push({ question: q.number, option: o.label, message: `${name}: needs at least one part.` }); continue; }
      if (q.part !== "B" && o.subParts.length !== 1) out.push({ question: q.number, option: o.label, message: `${name}: Part A questions cannot be split.` });
      if (o.subParts.some((s) => !(s.max > 0))) out.push({ question: q.number, option: o.label, message: `${name}: every part needs marks above 0.` });
      const sum = round(o.subParts.reduce((a, s) => a + s.max, 0));
      if (sum !== q.max) out.push({ question: q.number, option: o.label, message: `${name}: the parts add up to ${sum}, but the question is ${q.max} marks.` });
    }
  }
  if (round(total) !== EXAM_TOTAL) out.push({ question: null, message: `The paper adds up to ${round(total)} marks, not ${EXAM_TOTAL}.` });
  return out;
}

/** Stable id of a sub-part cell, used by the marks grid and the engine: "Q21.a.2". */
export const cellKey = (qNumber: number, optLabel: string, subLabel: string) => `Q${qNumber}.${optLabel}.${subLabel}`;

/** Marks validation (spec 4.5c): 0 to the maximum, in steps of 0.5. Returns a message or null. */
export function checkMark(v: number, max: number): string | null {
  if (!Number.isFinite(v)) return "Type a number.";
  if (v < 0) return "Marks cannot be negative.";
  if (v > max) return `${v} is more than the maximum of ${max}.`;
  if (Math.abs(v * 2 - Math.round(v * 2)) > 1e-9) return "Use steps of 0.5.";
  return null;
}
