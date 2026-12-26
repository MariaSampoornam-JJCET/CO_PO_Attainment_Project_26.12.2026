"use server";

import { redirect } from "next/navigation";
import { prisma } from "@copo/db";
import { DUMMY_HASH, MIN_PASSWORD_LENGTH, hashPassword, verifyPassword } from "@/lib/password";
import { createSession, destroySession } from "@/lib/session";
import { getCurrentUser } from "@/lib/auth";

export type FormState = { error?: string; ok?: string; email?: string } | undefined;

const MAX_FAILS = 5;
const FAIL_WINDOW_MS = 10 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Please enter your email and password.", email };

  const user = await prisma.user.findUnique({ where: { email } });
  const now = new Date();

  if (user?.lockedUntil && user.lockedUntil > now) {
    const mins = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60000);
    return { error: `Too many wrong attempts. Please try again in ${mins} minute${mins === 1 ? "" : "s"}.`, email };
  }

  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) {
    if (user) {
      const windowOpen = user.firstFailedAt && now.getTime() - user.firstFailedAt.getTime() < FAIL_WINDOW_MS;
      const count = windowOpen ? user.failedLogins + 1 : 1;
      await prisma.user.update({
        where: { id: user.id },
        data:
          count >= MAX_FAILS
            ? { failedLogins: 0, firstFailedAt: null, lockedUntil: new Date(now.getTime() + LOCK_MS) }
            : { failedLogins: count, firstFailedAt: windowOpen ? user.firstFailedAt : now },
      });
    }
    return { error: "The email or password is not correct.", email };
  }

  if (!user.active) return { error: "This account is disabled. Please contact your HOD.", email };

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLogins: 0, firstFailedAt: null, lockedUntil: null, lastLoginAt: now },
  });
  await createSession(user.id);
  redirect(user.mustChangePassword ? "/change-password" : "/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

export async function changePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const again = String(form.get("again") ?? "");

  if (!(await verifyPassword(current, user.passwordHash))) return { error: "The current password is not correct." };
  if (next.length < MIN_PASSWORD_LENGTH) return { error: `The new password must have at least ${MIN_PASSWORD_LENGTH} characters.` };
  if (next !== again) return { error: "The two new passwords are not the same." };
  if (next === current) return { error: "The new password must be different from the current one." };

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next), mustChangePassword: false } });
  await prisma.auditLog.create({ data: { userId: user.id, action: "PASSWORD_CHANGED", entity: "User", entityId: user.id } });
  redirect("/");
}
