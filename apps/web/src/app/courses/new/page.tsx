import { notFound } from "next/navigation";
import { prisma } from "@copo/db";
import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import { NewCourseForm } from "./NewCourseForm";

export default async function NewCoursePage() {
  const user = await requireUser();
  if (user.role !== "FACULTY") notFound();
  const [regulations, departments] = await Promise.all([
    prisma.regulation.findMany({ orderBy: { code: "desc" }, select: { id: true, code: true } }),
    prisma.department.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, shortName: true } }),
  ]);
  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-xl font-semibold">New course</h1>
        <p className="mt-1 text-sm text-slate-600">One course here is one class studying one subject with you, for example CS25C07 for IT-A. You add the students and COs on the next pages.</p>
        <NewCourseForm regulations={regulations} departments={departments} defaultDepartmentId={user.departmentId} />
      </main>
    </>
  );
}
