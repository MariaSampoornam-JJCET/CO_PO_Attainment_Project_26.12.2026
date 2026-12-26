import { prisma } from "@copo/db";
import { AppHeader } from "@/components/AppHeader";
import { requireAdmin } from "@/lib/auth";
import { FacultyManager } from "./FacultyManager";

export default async function FacultyPage() {
  const admin = await requireAdmin();
  const faculty = await prisma.user.findMany({
    where: { departmentId: admin.departmentId, role: "FACULTY" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, designation: true, active: true, mustChangePassword: true, lastLoginAt: true },
  });
  return (
    <>
      <AppHeader user={admin} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-xl font-semibold">Faculty accounts, {admin.department.name}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create a login for each faculty member. They receive a temporary password and must choose their own at the first login.
        </p>
        <FacultyManager faculty={faculty.map((f) => ({ ...f, lastLoginAt: f.lastLoginAt?.toISOString() ?? null }))} />
      </main>
    </>
  );
}
