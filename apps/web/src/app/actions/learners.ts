"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { editableOffering } from "@/lib/offering";
import { findExam, isExamType } from "@/lib/exam";

type Msg = { error?: string; ok?: string };

/** Improvement retest totals (out of the exam maximum), entered by the faculty. Blank removes the retest. */
export async function saveRetest(offeringId: string, type: string, entries: { studentId: string; value: string }[]): Promise<Msg> {
  try {
    const r = await editableOffering(offeringId);
    if (!r.ok) return { error: r.error };
    if (!isExamType(type)) return { error: "Unknown exam." };
    const exam = await findExam(offeringId, type);
    if (!exam) return { error: "This exam has no data yet." };
    const students = new Set((await prisma.student.findMany({ where: { offeringId }, select: { id: true } })).map((s) => s.id));
    const ops = [];
    for (const e of entries) {
      if (!students.has(e.studentId)) return { error: "A student in the list is not part of this course. Reload the page." };
      const text = e.value.trim();
      let value: number | null = null;
      if (text !== "") {
        value = Number(text);
        if (!Number.isFinite(value) || value < 0 || value > exam.maxMarks) return { error: `A retest mark must be between 0 and ${exam.maxMarks}.` };
      }
      ops.push(prisma.examStudent.upsert({ where: { examId_studentId: { examId: exam.id, studentId: e.studentId } }, create: { examId: exam.id, studentId: e.studentId, improvementRetest: value }, update: { improvementRetest: value } }));
    }
    await prisma.$transaction(ops, { timeout: 60_000, maxWait: 15_000 });
    revalidatePath(`/courses/${offeringId}/learners`);
    return { ok: "Retest marks saved." };
  } catch (e) {
    if (typeof (e as { digest?: unknown })?.digest === "string" && /^NEXT_/.test((e as { digest: string }).digest)) throw e;
    console.error(e);
    return { error: "The connection to the database was interrupted. Nothing was lost. Please try again in a moment." };
  }
}

/** Assignment marks (out of 10), typed or pasted by the faculty. They are for the course file only and never affect CO attainment. */
export async function saveAssignmentMarks(offeringId: string, number: number, entries: { studentId: string; value: string }[]): Promise<Msg> {
  try {
    const r = await editableOffering(offeringId);
    if (!r.ok) return { error: r.error };
    if (number !== 1 && number !== 2) return { error: "Unknown assignment." };
    const students = new Set((await prisma.student.findMany({ where: { offeringId }, select: { id: true } })).map((s) => s.id));
    const set: { studentId: string; value: number }[] = [];
    const clear: string[] = [];
    for (const e of entries) {
      if (!students.has(e.studentId)) return { error: "A student in the list is not part of this course. Reload the page." };
      const t = e.value.trim();
      if (t === "") { clear.push(e.studentId); continue; }
      const v = Number(t);
      if (!Number.isFinite(v) || v < 0 || v > 10) return { error: "An assignment mark must be between 0 and 10." };
      set.push({ studentId: e.studentId, value: v });
    }
    await prisma.$transaction([
      ...set.map((s) => prisma.assignmentMark.upsert({ where: { studentId_number: { studentId: s.studentId, number } }, create: { studentId: s.studentId, number, value: s.value }, update: { value: s.value } })),
      prisma.assignmentMark.deleteMany({ where: { number, studentId: { in: clear } } }),
    ], { timeout: 60_000, maxWait: 15_000 });
    revalidatePath(`/courses/${offeringId}/learners`);
    return { ok: "Assignment marks saved." };
  } catch (e) {
    if (typeof (e as { digest?: unknown })?.digest === "string" && /^NEXT_/.test((e as { digest: string }).digest)) throw e;
    console.error(e);
    return { error: "The connection to the database was interrupted. Nothing was lost. Please try again in a moment." };
  }
}
