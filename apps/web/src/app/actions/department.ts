"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { requireAdmin } from "@/lib/auth";
import { statementLines } from "@/lib/lines";

export type DepartmentState = { error?: string; ok?: string } | undefined;

/** The HOD edits only their own department's vision, mission and PEOs. */
export async function saveDepartmentProfile(_prev: DepartmentState, form: FormData): Promise<DepartmentState> {
  const admin = await requireAdmin();
  const vision = String(form.get("vision") ?? "").trim();
  const missions = statementLines(String(form.get("missions") ?? ""));
  const peos = statementLines(String(form.get("peos") ?? ""));
  if ([vision, ...missions, ...peos].join("").length > 10_000) return { error: "That is too much text. Please shorten it." };
  await prisma.department.update({ where: { id: admin.departmentId }, data: { vision: vision || null, missions, peos } });
  await prisma.auditLog.create({ data: { userId: admin.id, action: "DEPARTMENT_PROFILE_SAVED", entity: "Department", entityId: admin.departmentId } });
  revalidatePath("/admin/department");
  return { ok: "Saved." };
}
