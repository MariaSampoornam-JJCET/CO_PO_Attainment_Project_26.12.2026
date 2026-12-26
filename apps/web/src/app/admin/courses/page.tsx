import Link from "next/link";
import { prisma } from "@copo/db";
import { AppHeader } from "@/components/AppHeader";
import { requireAdmin } from "@/lib/auth";

export default async function DepartmentCourses() {
  const admin = await requireAdmin();
  const offerings = await prisma.courseOffering.findMany({
    where: { course: { departmentId: admin.departmentId } },
    orderBy: [{ academicYear: "desc" }, { createdAt: "desc" }],
    include: { course: true, owner: { select: { name: true } }, _count: { select: { students: true } } },
  });
  return (
    <>
      <AppHeader user={admin} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-xl font-semibold">Department courses, {admin.department.name}</h1>
        <p className="mt-1 text-sm text-slate-600">Every course of your department. You can open and download them, but not change them.</p>
        <div className="card mt-4 overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr><th className="px-4 py-2">Course</th><th className="px-4 py-2">Faculty</th><th className="px-4 py-2">Section</th><th className="px-4 py-2">Year</th><th className="px-4 py-2">Students</th></tr></thead>
            <tbody>
              {offerings.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No courses yet.</td></tr>}
              {offerings.map((o) => (
                <tr key={o.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-2"><Link href={`/courses/${o.id}`} className="font-medium text-indigo-700 hover:underline">{o.course.code} · {o.course.name}</Link></td>
                  <td className="px-4 py-2">{o.owner.name}</td><td className="px-4 py-2">{o.section}</td><td className="px-4 py-2">{o.academicYear}</td><td className="px-4 py-2">{o._count.students}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
