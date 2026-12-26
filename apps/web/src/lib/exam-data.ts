import { prisma } from "@copo/db";
import { chooseOption, internalAttainment, resolveThresholds, validatePattern, type ExamInput } from "@copo/engine";
import { toEngineQuestions, toPattern, type ExamFull } from "./exam";

/** Marks of one exam in the engine's shape, plus the facts the screen needs. */
export async function examData(exam: ExamFull, offeringId: string) {
  const [students, marks, rows, cos, off] = await Promise.all([
    prisma.student.findMany({ where: { offeringId }, orderBy: { regNo: "asc" }, select: { id: true, regNo: true, name: true } }),
    prisma.mark.findMany({ where: { examId: exam.id }, select: { studentId: true, subPartId: true, value: true } }),
    prisma.examStudent.findMany({ where: { examId: exam.id } }),
    prisma.cO.findMany({ where: { offeringId }, orderBy: { order: "asc" }, select: { code: true } }),
    prisma.courseOffering.findUnique({ where: { id: offeringId }, select: { thresholds: true } }),
  ]);
  const coCodes = cos.map((c) => c.code);
  const t = resolveThresholds(off?.thresholds);
  const absent = new Set(rows.filter((r) => r.absent).map((r) => r.studentId));
  const byStudent = new Map<string, Record<string, number | null>>();
  for (const m of marks) {
    const o = byStudent.get(m.studentId) ?? {};
    o[m.subPartId] = m.value;
    byStudent.set(m.studentId, o);
  }
  const questions = toEngineQuestions(exam);
  const input: ExamInput = {
    id: exam.id, conducted: exam.conducted, entryMode: exam.entryMode, questions,
    students: students.map((s) => ({ studentId: s.id, absent: absent.has(s.id), marks: byStudent.get(s.id) ?? {} })),
  };
  const problems = validatePattern(toPattern(exam), coCodes);
  const result = internalAttainment([{ ...input, conducted: true, entryMode: "QUESTION_WISE" }], coCodes, t);

  // Maximum marks per CO over the students (it can differ because of either/or), shown as min-max.
  const range: Record<string, { min: number; max: number }> = {};
  for (const s of input.students) {
    if (s.absent || !Object.values(s.marks).some((v) => typeof v === "number")) continue;
    const perCo: Record<string, number> = {};
    for (const q of questions) {
      const { option } = chooseOption(q, s.marks);
      perCo[option.co] = (perCo[option.co] ?? 0) + option.items.reduce((a, i) => a + i.max, 0);
    }
    for (const [co, v] of Object.entries(perCo)) {
      const r = range[co] ?? { min: v, max: v };
      range[co] = { min: Math.min(r.min, v), max: Math.max(r.max, v) };
    }
  }
  const marksByStudent = Object.fromEntries(marks.filter((m) => m.value !== null).map((m) => [`${m.studentId}:${m.subPartId}`, m.value as number]));
  const totals = Object.fromEntries(rows.filter((r) => r.totalMarks !== null).map((r) => [r.studentId, r.totalMarks as number]));
  return { students, coCodes, thresholds: t, input, problems, result, range, marksByStudent, totals, absentIds: [...absent], hasMarks: marks.some((m) => m.value !== null) };
}
