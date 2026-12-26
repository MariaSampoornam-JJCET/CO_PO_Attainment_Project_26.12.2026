import Link from "next/link";
import { prisma } from "@copo/db";
import { loadOffering } from "@/lib/offering";
import { courseAttainment } from "@/lib/attainment";
import { GradeGrid } from "./GradeGrid";

export default async function UniversityPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  const { canEdit, offering } = await loadOffering(offeringId);
  const [students, see, gradeMap, a] = await Promise.all([
    prisma.student.findMany({ where: { offeringId }, orderBy: { regNo: "asc" }, select: { id: true, regNo: true, name: true } }),
    prisma.seeResult.findMany({ where: { student: { offeringId } }, select: { studentId: true, grade: true } }),
    prisma.gradeMap.findMany({ where: { regulationId: offering.course.regulationId }, orderBy: { order: "asc" } }),
    courseAttainment(offeringId),
  ]);
  if (students.length === 0) return <section className="card"><p className="text-sm">Add the students first in <Link className="text-indigo-700 underline" href={`/courses/${offeringId}/setup`}>step 1</Link>.</p></section>;

  const dist = gradeMap.map((g) => ({ ...g, n: see.filter((s) => s.grade === g.grade).length }));
  const cut = a.reg.seeCutGrade ?? "B";
  const pending = students.length - see.length;

  return (
    <div className="space-y-4">
      <section className="card">
        <h2 className="text-base font-semibold">University result</h2>
        <p className="mt-1 text-sm text-slate-600">Enter the grade of every student. Students at grade {cut} or above count as attained. The share of such students gives the level (60% or more is level 3, 50% level 2, 45% level 1 by default). U, SA and WC are failed grades.</p>
        {a.seeResult.classPct === null ? (
          <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">No grades yet. The CO attainment stays provisional until the university result is entered.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-md bg-slate-50 p-3"><p className="text-xs text-slate-500">Students at {cut} or above</p><p className="text-lg font-semibold">{a.seeResult.classPct.toFixed(1)}%</p></div>
            <div className="rounded-md bg-slate-50 p-3"><p className="text-xs text-slate-500">Graded students</p><p className="text-lg font-semibold">{a.seeResult.graded} of {students.length}</p></div>
            <div className="rounded-md bg-indigo-50 p-3"><p className="text-xs text-slate-500">University attainment level</p><p className="text-lg font-semibold">Level {a.seeResult.level}</p></div>
          </div>
        )}
        {pending > 0 && see.length > 0 && <p className="mt-2 text-sm text-amber-800">{pending} student{pending === 1 ? " is" : "s are"} still pending and not counted.</p>}
        {see.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {dist.map((g) => <span key={g.grade} className={`rounded-full border px-2.5 py-1 ${g.isFail ? "border-red-200 bg-red-50 text-red-800" : "border-slate-200 bg-white"}`}>{g.grade}: {g.n}</span>)}
          </div>
        )}
      </section>
      <GradeGrid offeringId={offeringId} students={students} initial={Object.fromEntries(see.map((s) => [s.studentId, s.grade]))} grades={gradeMap.map((g) => g.grade)} canEdit={canEdit} />
    </div>
  );
}
