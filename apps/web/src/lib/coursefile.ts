import { prisma } from "@copo/db";

/** Course file content stored as small JSON documents, one per (kind, key). */
export type Kind = "CHECK" | "MENTOR" | "FLIPPED" | "PROJECT" | "CBS" | "FILE" | "OPENHOUR";
export const KINDS: Kind[] = ["CHECK", "MENTOR", "FLIPPED", "PROJECT", "CBS", "FILE", "OPENHOUR"];
export const ACTIVITY_MAX = { FLIPPED: 10, PROJECT: 20, CBS: 10 } as const;
export type ActivityKind = keyof typeof ACTIVITY_MAX;

export async function getEntry<T = Record<string, unknown>>(offeringId: string, kind: Kind, key: string): Promise<T | null> {
  const e = await prisma.courseFileEntry.findUnique({ where: { offeringId_kind_key: { offeringId, kind, key } } });
  return (e?.data as T) ?? null;
}
export async function getEntries<T = Record<string, unknown>>(offeringId: string, kind: Kind): Promise<Record<string, T>> {
  const rows = await prisma.courseFileEntry.findMany({ where: { offeringId, kind } });
  return Object.fromEntries(rows.map((r) => [r.key, r.data as T]));
}
/** slot -> studentId -> { value, absent } */
export async function getActivityMarks(offeringId: string, kind: ActivityKind) {
  const rows = await prisma.activityMark.findMany({ where: { kind, student: { offeringId } }, select: { studentId: true, slot: true, value: true, absent: true } });
  const out: Record<number, Record<string, { value: number | null; absent: boolean }>> = {};
  for (const r of rows) (out[r.slot] ??= {})[r.studentId] = { value: r.value, absent: r.absent };
  return out;
}

export type MentorRow = { problem: string; guidance: string; action: string };
export const PROBLEMS = ["Very low marks", "Low marks, many arrears", "Low marks, irregular study", "Not focused, little preparation", "Weak in basics", "Repeated low marks", "Moderate low marks", "Absent for the test", "Average score"];
export const GUIDANCE = ["Told to manage time, study daily, attend all classes", "Told to revise concepts, study with friends", "Taught revision tips, daily planning", "Strong advice on studies, career guidance", "Encouraged to follow study plan", "Given study tips, old papers to practice", "Asked to work on weak topics", "Explained fundamentals, asked to clear doubts", "Told to avoid distractions, focus on concepts"];
export const ACTIONS = ["Counseling was given", "Motivation was given", "Assignment was given", "Remedial class was arranged", "Retest was conducted", "Parents were informed"];

/** A starting suggestion for one slow learner from the mark and the arrears. The faculty edits it. */
export function suggestMentoring(pct: number | null, arrears: number): MentorRow {
  if (pct === null) return { problem: "Absent for the test", guidance: "Told to write the retest and attend the remedial classes", action: "Retest was conducted" };
  if (arrears >= 3) return { problem: "Low marks, many arrears", guidance: "Told to revise concepts, study with friends", action: "Counseling was given" };
  if (pct < 30) return { problem: "Very low marks", guidance: "Told to manage time, study daily, attend all classes", action: "Counseling was given" };
  if (pct < 40) return { problem: "Low marks, irregular study", guidance: "Given study tips, old papers to practice", action: "Assignment was given" };
  return { problem: "Moderate low marks", guidance: "Asked to work on weak topics", action: "Motivation was given" };
}
