import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@copo/db";
import { readSessionUserId } from "./session";

export const getCurrentUser = cache(async () => {
  const id = await readSessionUserId();
  if (!id) return null;
  const user = await prisma.user.findUnique({ where: { id }, include: { department: true } });
  if (!user || !user.active) return null; // a disabled user is logged out at once
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** Any logged-in user. Sends visitors to the login page, and users with a temporary password to the change-password page. */
export async function requireUser(opts: { allowTempPassword?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !opts.allowTempPassword) redirect("/change-password");
  return user;
}

/** Admin (HOD) only. Others see the "not found" page, so the existence of admin pages is not revealed. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") notFound();
  return user;
}
