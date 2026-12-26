import { levelFromPct, type Level } from "./levels";
import type { Thresholds } from "./settings";

/** Counts for Very High (5), High (4), Average (3), Below Average (2), Low (1). */
export type SurveyCounts = { n5: number; n4: number; n3: number; n2: number; n1: number };

export const surveyTotal = (c: SurveyCounts) => c.n5 + c.n4 + c.n3 + c.n2 + c.n1;

/** Spec 5.2. Returns null when nobody answered. */
export function questionPct(c: SurveyCounts): number | null {
  const T = surveyTotal(c);
  if (T === 0) return null;
  return ((5 * c.n5 + 4 * c.n4 + 3 * c.n3 + 2 * c.n2 + 1 * c.n1) / (5 * T)) * 100;
}

/** Survey result of one CO from its question counts. "No data" if any question has no answers. */
export function coSurvey(questions: SurveyCounts[], levels: Thresholds["levels"]): { pct: number | null; level: Level | null } {
  const pcts = questions.map(questionPct);
  if (pcts.length === 0 || pcts.some((p) => p === null)) return { pct: null, level: null };
  const pct = (pcts as number[]).reduce((a, b) => a + b, 0) / pcts.length;
  return { pct, level: levelFromPct(pct, levels) };
}
