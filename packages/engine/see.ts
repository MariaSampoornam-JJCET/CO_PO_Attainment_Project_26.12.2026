import { levelFromPct, type Level } from "./levels";
import type { Thresholds } from "./settings";

export type GradeRule = { grade: string; attainmentValue?: number; aboveCut: boolean };

/**
 * R2025 grade method (spec 3.2a): the share of graded students at or above the cut grade is judged
 * with the same class limits as a CO. The result is the same for every CO.
 */
export function seeByGradeCriteria(grades: (string | null | undefined)[], rules: GradeRule[], levels: Thresholds["levels"]): { classPct: number | null; level: Level | null; graded: number } {
  const known = new Map(rules.map((r) => [r.grade.trim().toUpperCase(), r]));
  const graded = grades.map((g) => (g ?? "").trim().toUpperCase()).filter((g) => known.has(g));
  if (graded.length === 0) return { classPct: null, level: null, graded: 0 };
  const ok = graded.filter((g) => known.get(g)!.aboveCut).length;
  const classPct = (ok / graded.length) * 100;
  return { classPct, level: levelFromPct(classPct, levels), graded: graded.length };
}

/** Grade-average method (R2021). Kept for older regulations; not used in R2025. */
export function seeByGradeAverage(grades: (string | null | undefined)[], rules: GradeRule[]): number | null {
  const known = new Map(rules.map((r) => [r.grade.trim().toUpperCase(), r]));
  const v = grades.map((g) => known.get((g ?? "").trim().toUpperCase())).filter((r): r is GradeRule => !!r && typeof r.attainmentValue === "number");
  if (v.length === 0) return null;
  return v.reduce((a, r) => a + r.attainmentValue!, 0) / v.length;
}
