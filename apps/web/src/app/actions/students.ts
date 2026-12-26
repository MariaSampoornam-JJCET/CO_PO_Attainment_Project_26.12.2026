"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { MAX_UPLOAD_BYTES, parseStudentFile, parseStudentText, type StudentPreview } from "@copo/excel";
import { editableOffering } from "@/lib/offering";

export type PreviewState = ({ error?: string } & Partial<StudentPreview>) | undefined;
export type AddState = { error?: string; ok?: string } | undefined;

/** Step 1 of adding students: read the file or pasted text and show what would be added. Nothing is saved yet. */
export async function previewStudents(offeringId: string, _prev: PreviewState, form: FormData): Promise<PreviewState> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const existing = (await prisma.student.findMany({ where: { offeringId }, select: { regNo: true } })).map((s) => s.regNo);

  const file = form.get("file");
  const pasted = String(form.get("pasted") ?? "");
  try {
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_UPLOAD_BYTES) return { error: "The file is larger than 5 MB." };
      return await parseStudentFile(Buffer.from(await file.arrayBuffer()), file.name, existing);
    }
    if (pasted.trim()) return parseStudentText(pasted, existing);
    return { error: "Choose a file, or paste the student list into the box." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "The file could not be read." };
  }
}

/** Step 2: save the confirmed rows. The server checks them again, so a changed page cannot slip bad data in. */
export async function addStudents(offeringId: string, rows: { regNo: string; name: string; arrears: number }[]): Promise<AddState> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const existing = (await prisma.student.findMany({ where: { offeringId }, select: { regNo: true } })).map((s) => s.regNo);
  const check = parseStudentText(rows.map((x) => `${x.regNo}\t${x.name}\t${x.arrears}`).join("\n"), existing);
  if (check.errors.length) return { error: `${check.errors.length} row(s) are not valid: ${check.errors[0].message}` };
  if (check.rows.length === 0) return { error: "There are no students to add." };

  await prisma.student.createMany({ data: check.rows.map((s) => ({ offeringId, regNo: s.regNo, name: s.name, arrears: s.arrears })) });
  await prisma.auditLog.create({ data: { userId: r.user.id, action: "STUDENTS_ADDED", entity: "CourseOffering", entityId: offeringId, detail: { count: check.rows.length } } });
  revalidatePath(`/courses/${offeringId}`, "layout");
  return { ok: `${check.rows.length} student${check.rows.length === 1 ? "" : "s"} added.` };
}

/** Removes one student and only that student's own data (marks, exam rows, university grade, survey response). */
export async function removeStudent(offeringId: string, studentId: string): Promise<AddState> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const s = await prisma.student.findFirst({ where: { id: studentId, offeringId } });
  if (!s) return { error: "Student not found." };
  await prisma.$transaction([
    prisma.mark.deleteMany({ where: { studentId } }),
    prisma.examStudent.deleteMany({ where: { studentId } }),
    prisma.seeResult.deleteMany({ where: { studentId } }),
    prisma.surveyResponse.deleteMany({ where: { studentId } }),
    prisma.student.delete({ where: { id: studentId } }),
  ]);
  await prisma.auditLog.create({ data: { userId: r.user.id, action: "STUDENT_REMOVED", entity: "Student", entityId: studentId, detail: { regNo: s.regNo } } });
  revalidatePath(`/courses/${offeringId}`, "layout");
  return { ok: `${s.regNo} removed.` };
}
