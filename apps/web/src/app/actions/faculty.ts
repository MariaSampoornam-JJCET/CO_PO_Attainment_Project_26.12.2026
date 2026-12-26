"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { requireAdmin } from "@/lib/auth";
import { generateTempPassword, hashPassword } from "@/lib/password";

export type FacultyState = { error?: string; ok?: string; tempPassword?: string; email?: string } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Loads a faculty member of the admin's own department, or null. The department check is the access rule. */
async function ownFaculty(adminDepartmentId: string, userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  return u && u.departmentId === adminDepartmentId && u.role === "FACULTY" ? u : null;
}

export async function createFaculty(_prev: FacultyState, form: FormData): Promise<FacultyState> {
  const admin = await requireAdmin();
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const designation = String(form.get("designation") ?? "").trim() || "Assistant Professor";

  if (!name) return { error: "Please enter the faculty name." };
  if (!EMAIL.test(email)) return { error: "Please enter a valid college email address." };
  if (await prisma.user.findUnique({ where: { email } })) return { error: "An account with this email already exists." };

  const tempPassword = generateTempPassword();
  const user = await prisma.user.create({
    data: {
      name,
      email,
      designation,
      role: "FACULTY",
      departmentId: admin.departmentId,
      passwordHash: await hashPassword(tempPassword),
      mustChangePassword: true,
    },
  });
  await prisma.auditLog.create({ data: { userId: admin.id, action: "FACULTY_CREATED", entity: "User", entityId: user.id, detail: { email } } });
  revalidatePath("/admin/faculty");
  return { ok: `Account created for ${name}.`, tempPassword, email };
}

export async function setFacultyActive(userId: string, active: boolean): Promise<void> {
  const admin = await requireAdmin();
  const target = await ownFaculty(admin.departmentId, userId);
  if (!target) return;
  await prisma.user.update({ where: { id: target.id }, data: { active } });
  await prisma.auditLog.create({ data: { userId: admin.id, action: active ? "FACULTY_ENABLED" : "FACULTY_DISABLED", entity: "User", entityId: target.id } });
  revalidatePath("/admin/faculty");
}

export async function resetFacultyPassword(userId: string): Promise<FacultyState> {
  const admin = await requireAdmin();
  const target = await ownFaculty(admin.departmentId, userId);
  if (!target) return { error: "Faculty member not found." };
  const tempPassword = generateTempPassword();
  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash: await hashPassword(tempPassword), mustChangePassword: true, failedLogins: 0, firstFailedAt: null, lockedUntil: null },
  });
  await prisma.auditLog.create({ data: { userId: admin.id, action: "PASSWORD_RESET", entity: "User", entityId: target.id } });
  revalidatePath("/admin/faculty");
  return { ok: `Temporary password set for ${target.name}.`, tempPassword, email: target.email };
}
