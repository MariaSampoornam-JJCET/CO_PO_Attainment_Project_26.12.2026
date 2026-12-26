/** Per-course settings the faculty can edit (spec 4.3). Stored as JSON on the course offering. */
export type Thresholds = {
  /** A student "attains" a CO with this percentage or more (default 60). */
  studentCoPct: number;
  /** Class levels: percentage of students attaining, for level 3 / 2 / 1 (default 60 / 50 / 45). */
  levels: { l3: number; l2: number; l1: number };
  /** Learner analysis (spec 6): above `bright` = Bright, below `weak` = Weak; `fast` and above = Fast Learner. */
  learner: { bright: number; weak: number; fast: number };
  /** PO attained when direct attainment >= this percentage of the PO maximum (default 60). */
  poTargetPct: number;
};

export const DEFAULT_THRESHOLDS: Thresholds = {
  studentCoPct: 60,
  levels: { l3: 60, l2: 50, l1: 45 },
  learner: { bright: 75, weak: 50, fast: 50 },
  poTargetPct: 60,
};

const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** Fills missing or invalid values with the defaults, so old or partial JSON never breaks a screen. */
export function resolveThresholds(raw: unknown, poTargetFromRegulation?: number): Thresholds {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const d = DEFAULT_THRESHOLDS;
  return {
    studentCoPct: num(r.studentCoPct, d.studentCoPct),
    levels: {
      l3: num(r.levels?.l3, d.levels.l3),
      l2: num(r.levels?.l2, d.levels.l2),
      l1: num(r.levels?.l1, d.levels.l1),
    },
    learner: {
      bright: num(r.learner?.bright, d.learner.bright),
      weak: num(r.learner?.weak, d.learner.weak),
      fast: num(r.learner?.fast, d.learner.fast),
    },
    poTargetPct: num(r.poTargetPct, poTargetFromRegulation ?? d.poTargetPct),
  };
}

/** Returns a plain-English problem, or null when the settings are acceptable. */
export function validateThresholds(t: Thresholds): string | null {
  const pct = (v: number) => v > 0 && v <= 100;
  if (![t.studentCoPct, t.levels.l3, t.levels.l2, t.levels.l1, t.poTargetPct, t.learner.bright, t.learner.weak, t.learner.fast].every(pct))
    return "Every percentage must be a number between 1 and 100.";
  if (!(t.levels.l3 >= t.levels.l2 && t.levels.l2 >= t.levels.l1))
    return "The class levels must go down from Level 3 to Level 1 (for example 60, 50, 45).";
  if (t.learner.weak > t.learner.bright) return "The Weak limit cannot be higher than the Bright limit.";
  return null;
}

/** "Internal : SEE" is typed as the internal share (for example 40); the two always add to 100. */
export function seeWeightFromInternal(internalPct: number): number | null {
  if (!Number.isFinite(internalPct) || internalPct < 0 || internalPct > 100) return null;
  return Math.round((100 - internalPct)) / 100;
}
export function internalPctFromSeeWeight(seeWeight: number): number {
  return Math.round((1 - seeWeight) * 100);
}
