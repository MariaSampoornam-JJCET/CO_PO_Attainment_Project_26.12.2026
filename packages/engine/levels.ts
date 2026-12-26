import type { Thresholds } from "./settings";

export type Level = 0 | 1 | 2 | 3;

/** Class percentage -> attainment level (spec 5.1 step 8). The same limits are used for survey and grades. */
export function levelFromPct(pct: number, levels: Thresholds["levels"]): Level {
  if (pct >= levels.l3) return 3;
  if (pct >= levels.l2) return 2;
  if (pct >= levels.l1) return 1;
  return 0;
}
