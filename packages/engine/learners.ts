import type { Thresholds } from "./settings";

/** Slow/fast learner analysis (spec 6). Performance and Category exist only here and never affect CO attainment. */
export type Performance = "Bright" | "Average" | "Weak" | "Absent" | "No marks";
export type Category = "Fast Learner" | "Slow Learner" | "Absent" | "No marks";

export type LearnerInput = {
  absent: boolean;
  /** Exam total as a percentage of the exam maximum, or null when nothing was entered. */
  original: number | null;
  /** Improvement retest total (percentage), entered by the faculty. */
  retest: number | null;
};

export type LearnerRow = {
  original: number | null;
  retest: number | null;
  effective: number | null; // the retest if there is one, else the original
  performance: Performance;
  category: Category;
  /** Same rules on the original mark only (the impact analysis compares this with the university result). */
  before: { performance: Performance; category: Category };
};

export function classify(m: number | null, absent: boolean, t: Thresholds["learner"]): { performance: Performance; category: Category } {
  if (m === null) return absent ? { performance: "Absent", category: "Absent" } : { performance: "No marks", category: "No marks" };
  const performance: Performance = m > t.bright ? "Bright" : m >= t.weak ? "Average" : "Weak";
  return { performance, category: m >= t.fast ? "Fast Learner" : "Slow Learner" };
}

export function learnerRow(i: LearnerInput, t: Thresholds["learner"]): LearnerRow {
  // A student who was absent but later has a retest or catch-up mark is judged on that mark.
  const effective = i.retest ?? i.original;
  const now = classify(effective, i.absent && effective === null, t);
  const before = classify(i.original, i.absent && i.original === null, t);
  return { original: i.original, retest: i.retest, effective, ...now, before };
}

export type LearnerSummary = { strength: number; slow: number; fast: number; absent: number; noMarks: number; bright: number; average: number; weak: number; slowPct: number | null; brightPct: number | null };

/** `which` picks the effective result (learner lists) or the before-retest result (impact analysis). */
export function summarise(rows: LearnerRow[], which: "now" | "before" = "now"): LearnerSummary {
  const get = (r: LearnerRow) => (which === "now" ? r : r.before);
  const n = (f: (r: LearnerRow) => boolean) => rows.filter(f).length;
  const strength = rows.length;
  const slow = n((r) => get(r).category === "Slow Learner");
  const bright = n((r) => get(r).performance === "Bright");
  return {
    strength, slow, fast: n((r) => get(r).category === "Fast Learner"),
    absent: n((r) => get(r).category === "Absent"), noMarks: n((r) => get(r).category === "No marks"),
    bright, average: n((r) => get(r).performance === "Average"), weak: n((r) => get(r).performance === "Weak"),
    slowPct: strength ? (slow / strength) * 100 : null, brightPct: strength ? (bright / strength) * 100 : null,
  };
}

/** Mark-range buckets (spec 6). The mark is rounded to a whole number first, then the lower bound picks the bucket. */
export const MARK_BUCKETS = ["0-10", "11-20", "21-30", "31-40", "41-49", "50-60", "61-70", "71-80", "81-90", "91-100"] as const;
export function markBucket(m: number): (typeof MARK_BUCKETS)[number] {
  const r = Math.round(Math.min(100, Math.max(0, m)));
  if (r <= 10) return "0-10";
  if (r <= 20) return "11-20";
  if (r <= 30) return "21-30";
  if (r <= 40) return "31-40";
  if (r <= 49) return "41-49";
  if (r <= 60) return "50-60";
  if (r <= 70) return "61-70";
  if (r <= 80) return "71-80";
  if (r <= 90) return "81-90";
  return "91-100";
}
export function distribution(marks: (number | null)[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(MARK_BUCKETS.map((b) => [b, 0]));
  for (const m of marks) if (m !== null) out[markBucket(m)]++;
  return out;
}

/** Internal marks out of 40: the exams that were conducted, each out of 100, scaled to 40 and rounded. */
export function internalOutOf40(effective: (number | null)[]): number | null {
  const used = effective.filter((m): m is number => m !== null);
  if (used.length === 0) return null;
  return Math.round((used.reduce((a, b) => a + b, 0) / (100 * used.length)) * 40);
}

/** University result: a failed grade is a slow learner, every other grade a fast learner. */
export const universityCategory = (isFail: boolean): "Slow Learner" | "Fast Learner" => (isFail ? "Slow Learner" : "Fast Learner");
