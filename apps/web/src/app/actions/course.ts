"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { requireUser } from "@/lib/auth";
import { editableOffering } from "@/lib/offering";
import { seeWeightFromInternal, validateThresholds, type Thresholds } from "@copo/engine";

export type CourseState = { error?: string; ok?: string } | undefined;

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function readDetails(form: FormData) {
  return {
    academicYear: text(form, "academicYear"),
    semesterType: text(form, "semesterType") as "ODD" | "EVEN",
    yearSem: text(form, "yearSem"),
    section: text(form, "section"),
    batch: text(form, "batch") || null,
  };
}

function checkDetails(d: ReturnType<typeof readDetails>): string | null {
  if (!/^\d{4}-\d{2}$/.test(d.academicYear)) return 'The academic year must look like "2026-27".';
  if (d.semesterType !== "ODD" && d.semesterType !== "EVEN") return "Please choose Odd or Even semester.";
  if (!d.yearSem) return 'Please enter the year and semester, for example "II/III".';
  if (!d.section) return 'Please enter the section, for example "IT-A".';
  return null;
}

export async function createCourse(_prev: CourseState, form: FormData): Promise<CourseState> {
  const user = await requireUser();
  if (user.role !== "FACULTY") return { error: "Only faculty create courses. The HOD can view them." };

  const code = text(form, "code").toUpperCase().replace(/\s+/g, "");
  const name = text(form, "name");
  const regulationId = text(form, "regulationId");
  const departmentId = text(form, "departmentId");
  const details = readDetails(form);

  if (!code) return { error: 'Please enter the course code, for example "CS25C07".' };
  if (!name) return { error: "Please enter the course name." };
  const problem = checkDetails(details);
  if (problem) return { error: problem };
  const [regulation, department] = await Promise.all([
    prisma.regulation.findUnique({ where: { id: regulationId } }),
    prisma.department.findUnique({ where: { id: departmentId } }),
  ]);
  if (!regulation) return { error: "Please choose the regulation." };
  if (!department) return { error: "Please choose the department." };

  // The subject is shared by all sections and faculty: find it, or create it.
  const course = await prisma.course.upsert({
    where: { departmentId_code_regulationId: { departmentId, code, regulationId } },
    update: {},
    create: { departmentId, code, name, regulationId },
  });
  const duplicate = await prisma.courseOffering.findFirst({
    where: { courseId: course.id, ownerId: user.id, academicYear: details.academicYear, semesterType: details.semesterType, section: details.section },
  });
  if (duplicate) return { error: `You already have ${code} for ${details.section} in ${details.academicYear}. Open it from "My courses".` };

  const offering = await prisma.courseOffering.create({
    data: { courseId: course.id, ownerId: user.id, ...details, seeWeight: regulation.defaultSeeWeight },
  });
  await prisma.auditLog.create({ data: { userId: user.id, action: "COURSE_CREATED", entity: "CourseOffering", entityId: offering.id, detail: { code } } });
  redirect(`/courses/${offering.id}/setup`);
}

export async function updateCourseDetails(offeringId: string, _prev: CourseState, form: FormData): Promise<CourseState> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const details = readDetails(form);
  const problem = checkDetails(details);
  if (problem) return { error: problem };
  const name = text(form, "name");
  if (!name) return { error: "Please enter the course name." };
  await prisma.$transaction([
    prisma.courseOffering.update({ where: { id: offeringId }, data: details }),
    prisma.course.update({ where: { id: r.offering.courseId }, data: { name } }),
  ]);
  revalidatePath(`/courses/${offeringId}`, "layout");
  return { ok: "Course details saved." };
}

export async function updateSettings(offeringId: string, _prev: CourseState, form: FormData): Promise<CourseState> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const n = (k: string) => Number(text(form, k));

  const seeWeight = seeWeightFromInternal(n("internalPct"));
  if (seeWeight === null) return { error: "The internal share must be a number between 0 and 100 (for example 40 for 40 : 60)." };

  const t: Thresholds = {
    studentCoPct: n("studentCoPct"),
    levels: { l3: n("l3"), l2: n("l2"), l1: n("l1") },
    learner: { bright: n("bright"), weak: n("weak"), fast: n("fast") },
    poTargetPct: n("poTargetPct"),
  };
  const problem = validateThresholds(t);
  if (problem) return { error: problem };

  const seeMethod = text(form, "seeMethod") === "QUESTION_WISE" ? "QUESTION_WISE" : "GRADE";
  await prisma.courseOffering.update({ where: { id: offeringId }, data: { seeWeight, seeMethod, thresholds: t } });
  await prisma.auditLog.create({ data: { userId: r.user.id, action: "SETTINGS_CHANGED", entity: "CourseOffering", entityId: offeringId, detail: { seeWeight, seeMethod, ...t } } });
  revalidatePath(`/courses/${offeringId}`, "layout");
  return { ok: "Settings saved." };
}

export async function setArchived(offeringId: string, archived: boolean): Promise<void> {
  const user = await requireUser();
  const offering = await prisma.courseOffering.findUnique({ where: { id: offeringId } });
  if (!offering || offering.ownerId !== user.id) return; // only the owner archives or reopens
  await prisma.courseOffering.update({ where: { id: offeringId }, data: { status: archived ? "CLOSED" : "OPEN" } });
  await prisma.auditLog.create({ data: { userId: user.id, action: archived ? "COURSE_ARCHIVED" : "COURSE_REOPENED", entity: "CourseOffering", entityId: offeringId } });
  revalidatePath(`/courses/${offeringId}`, "layout");
  revalidatePath("/courses");
}
