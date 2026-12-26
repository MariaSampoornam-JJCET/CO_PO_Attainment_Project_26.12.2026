"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { MAX_UPLOAD_BYTES, parseGradeFile, type GradePreview } from "@copo/excel";
import { editableOffering } from "@/lib/offering";

export type GradeUploadState = ({ error?: string } & Partial<GradePreview>) | undefined;
type Msg = { error?: string; ok?: string };

function guard<A extends unknown[], R extends { error?: string } | undefined>(fn: (...a: A) => Promise<R>) {
  return async (...a: A): Promise<R> => {
    try { return await fn(...a); } catch (e) {
      if (typeof (e as { digest?: unknown })?.digest === "string" && /^NEXT_/.test((e as { digest: string }).digest)) throw e;
      console.error(e);
      return { error: "The connection to the database was interrupted. Nothing was lost. Please try again in a moment." } as R;
    }
  };
}

async function _parseGradeUpload(offeringId: string, _prev: GradeUploadState, form: FormData): Promise<GradeUploadState> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose the grade file (.xlsx or .csv) first." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "The file is larger than 5 MB." };
  const [students, grades] = await Promise.all([
    prisma.student.findMany({ where: { offeringId }, select: { regNo: true } }),
    prisma.gradeMap.findMany({ where: { regulationId: r.offering.courseId ? (await prisma.course.findUniqueOrThrow({ where: { id: r.offering.courseId }, select: { regulationId: true } })).regulationId : "" }, select: { grade: true } }),
  ]);
  try {
    return await parseGradeFile(Buffer.from(await file.arrayBuffer()), file.name, students.map((s) => s.regNo), grades.map((g) => g.grade));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "The file could not be read." };
  }
}

/** Saves the grade of every student shown on the page. A blank grade means "pending" and removes any saved grade. */
async function _saveGrades(offeringId: string, entries: { studentId: string; grade: string }[]): Promise<Msg> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const course = await prisma.course.findUniqueOrThrow({ where: { id: r.offering.courseId }, select: { regulationId: true } });
  const [students, grades] = await Promise.all([
    prisma.student.findMany({ where: { offeringId }, select: { id: true } }),
    prisma.gradeMap.findMany({ where: { regulationId: course.regulationId }, select: { grade: true } }),
  ]);
  const ok = new Set(students.map((s) => s.id));
  const valid = new Set(grades.map((g) => g.grade));
  const set = entries.filter((e) => e.grade !== "");
  const clear = entries.filter((e) => e.grade === "").map((e) => e.studentId);
  if (entries.some((e) => !ok.has(e.studentId))) return { error: "A student in the list is not part of this course. Reload the page." };
  const badGrade = set.find((e) => !valid.has(e.grade));
  if (badGrade) return { error: `"${badGrade.grade}" is not a grade of this regulation.` };

  if (set.length)
    await prisma.$executeRaw`
      INSERT INTO "SeeResult" ("id","studentId","grade","createdAt","updatedAt")
      SELECT x.id, x.sid, x.g, now(), now()
      FROM unnest(${set.map(() => randomUUID())}::text[], ${set.map((e) => e.studentId)}::text[], ${set.map((e) => e.grade)}::text[]) AS x(id, sid, g)
      ON CONFLICT ("studentId") DO UPDATE SET "grade" = EXCLUDED."grade", "updatedAt" = now()`;
  if (clear.length) await prisma.seeResult.deleteMany({ where: { studentId: { in: clear } } });
  revalidatePath(`/courses/${offeringId}`, "layout");
  return { ok: `Grades saved for ${set.length} student${set.length === 1 ? "" : "s"}.` };
}

export const parseGradeUpload = guard(_parseGradeUpload);
export const saveGrades = guard(_saveGrades);
