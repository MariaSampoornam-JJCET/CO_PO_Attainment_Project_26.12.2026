import { notFound } from "next/navigation";
import { prisma } from "@copo/db";
import { requireUser, type CurrentUser } from "./auth";

/**
 * Loads a course offering for a page or action and applies the access rule (spec section 1):
 *  - the owner (faculty) can see and edit it while it is open;
 *  - the admin of the course's department can see it, read-only;
 *  - everyone else gets "not found", so the existence of other courses is not revealed.
 */
export async function loadOffering(id: string, user?: CurrentUser) {
  const u = user ?? (await requireUser());
  const offering = await prisma.courseOffering.findUnique({
    where: { id },
    include: { course: { include: { department: true, regulation: true } }, owner: { select: { name: true, designation: true } } },
  });
  if (!offering) notFound();
  const isOwner = offering.ownerId === u.id;
  const isDeptAdmin = u.role === "ADMIN" && offering.course.departmentId === u.departmentId;
  if (!isOwner && !isDeptAdmin) notFound();
  return { user: u, offering, isOwner, canEdit: isOwner && offering.status === "OPEN" };
}

/** For server actions: the offering, or an error text the form can show. Always re-checks access. */
export async function editableOffering(id: string): Promise<{ ok: true; user: CurrentUser; offering: Awaited<ReturnType<typeof loadOffering>>["offering"] } | { ok: false; error: string }> {
  const user = await requireUser();
  const { offering, canEdit } = await loadOffering(id, user);
  if (!canEdit) return { ok: false, error: offering.status === "CLOSED" ? "This course is archived. Reopen it to make changes." : "You can only change your own courses." };
  return { ok: true, user, offering };
}

/** PO columns for the CO-PO matrix: the regulation's POs plus the PSOs of the course's department. */
export async function matrixColumns(regulationId: string, departmentId: string) {
  return prisma.pO.findMany({
    where: { regulationId, OR: [{ departmentId: null }, { departmentId }] },
    orderBy: { order: "asc" },
    select: { id: true, code: true, kind: true, title: true },
  });
}

export const STEPS = [
  { key: "setup", label: "1. Course setup" },
  { key: "cos", label: "2. COs and CO-PO matrix" },
  { key: "internal", label: "3. Internal assessment" },
  { key: "survey", label: "4. Course end survey" },
  { key: "university", label: "5. University result" },
  { key: "attainment", label: "6. CO attainment" },
  { key: "po", label: "7. PO attainment" },
] as const;

/** Which steps are finished, from what is stored. Steps 3 to 7 are built in later stages. */
export async function stepProgress(offeringId: string) {
  const [students, cos, mapped] = await Promise.all([
    prisma.student.count({ where: { offeringId } }),
    prisma.cO.count({ where: { offeringId } }),
    prisma.cOPOMap.count({ where: { co: { offeringId }, level: { not: null } } }),
  ]);
  return { students, cos, mapped, setup: students > 0, cosDone: cos > 0 && mapped > 0 };
}
