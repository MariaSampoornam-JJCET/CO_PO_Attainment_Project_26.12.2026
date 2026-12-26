import Link from "next/link";
import { prisma } from "@copo/db";
import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";
import { stepProgress } from "@/lib/offering";

export default async function CoursesPage() {
  const user = await requireUser();
  const offerings = await prisma.courseOffering.findMany({
    where: { ownerId: user.id },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { course: { include: { regulation: true, department: true } }, _count: { select: { students: true } } },
  });
  const progress = await Promise.all(offerings.map((o) => stepProgress(o.id)));

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">My courses</h1>
          {user.role === "FACULTY" && <Link href="/courses/new" className="btn">New course</Link>}
        </div>

        {offerings.length === 0 ? (
          <div className="card mt-4 text-sm text-slate-600">
            <p className="font-medium text-slate-800">You have no courses yet.</p>
            <p className="mt-1">Press <strong>New course</strong>, enter the course code, regulation and section, then add your student list and COs.</p>
          </div>
        ) : (
          <div className="card mt-4 overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr><th className="px-4 py-2">Course</th><th className="px-4 py-2">Section</th><th className="px-4 py-2">Year</th><th className="px-4 py-2">Students</th><th className="px-4 py-2">Steps done</th><th className="px-4 py-2">Status</th></tr>
              </thead>
              <tbody>
                {offerings.map((o, i) => {
                  const p = progress[i];
                  const done = [p.setup, p.cosDone].filter(Boolean).length;
                  return (
                    <tr key={o.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                      <td className="px-4 py-2">
                        <Link href={`/courses/${o.id}`} className="font-medium text-indigo-700 hover:underline">{o.course.code} · {o.course.name}</Link>
                        <div className="text-xs text-slate-500">{o.course.regulation.code} · {o.course.department.shortName}</div>
                      </td>
                      <td className="px-4 py-2">{o.section}</td>
                      <td className="px-4 py-2">{o.academicYear}</td>
                      <td className="px-4 py-2">{o._count.students}</td>
                      <td className="px-4 py-2">{done} of 7</td>
                      <td className="px-4 py-2">{o.status === "OPEN" ? "Open" : <span className="text-slate-500">Archived</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
