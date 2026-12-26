import Link from "next/link";
import { prisma } from "@copo/db";
import { loadOffering } from "@/lib/offering";
import { EXAMS, ensureExam, findExam, gridColumns, isExamType, toPattern, type ExamTypeKey } from "@/lib/exam";
import { examData } from "@/lib/exam-data";
import { PatternEditor } from "./PatternEditor";
import { MarksGrid, MarksUpload, TotalOnlyGrid } from "./MarksGrid";
import { ExamFlags } from "./ExamFlags";

export default async function InternalPage({ params, searchParams }: { params: Promise<{ offeringId: string }>; searchParams: Promise<{ exam?: string }> }) {
  const { offeringId } = await params;
  const { exam: examParam } = await searchParams;
  const type: ExamTypeKey = isExamType(examParam) ? examParam : "IAT1";
  const { canEdit } = await loadOffering(offeringId);
  const [cos, students] = await Promise.all([
    prisma.cO.count({ where: { offeringId } }),
    prisma.student.count({ where: { offeringId } }),
  ]);
  const tabs = (
    <nav aria-label="Exams" className="flex gap-2 text-sm">
      {EXAMS.map((e) => <Link key={e.type} href={`/courses/${offeringId}/internal?exam=${e.type}`} className={`rounded-md border px-3 py-1.5 ${e.type === type ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white hover:bg-slate-100"}`}>{e.label}</Link>)}
    </nav>
  );

  if (cos === 0 || students === 0)
    return (
      <div className="space-y-4">{tabs}
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {students === 0 ? "Add the student list in Step 1 first." : "Add the course outcomes in Step 2 first."} The question pattern needs the COs, and the marks need the students.
        </p>
      </div>
    );

  const exam = canEdit ? await ensureExam(offeringId, type) : await findExam(offeringId, type);
  if (!exam) return <div className="space-y-4">{tabs}<p className="text-sm text-slate-600">This exam has not been set up yet.</p></div>;

  const d = await examData(exam, offeringId);
  const columns = gridColumns(exam);
  const others = EXAMS.filter((e) => e.type !== type);
  const patternOk = d.problems.length === 0;
  const questionWise = exam.entryMode === "QUESTION_WISE";
  const both = d.result.issues.filter((i) => i.kind === "BOTH_OPTIONS");
  const coOf = (n: string) => d.result.perCo[n];

  return (
    <div className="space-y-5">
      {tabs}
      <ExamFlags offeringId={offeringId} type={type} canEdit={canEdit} conducted={exam.conducted} entryMode={exam.entryMode} />
      {!exam.conducted ? (
        <p role="status" className="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-700">Not conducted. This exam is ignored in the CO attainment and the learner analysis.</p>
      ) : (
        <>
          {questionWise && (
            <section className="space-y-2">
              <h2 className="text-base font-semibold">a) Question pattern</h2>
              <p className="text-sm text-slate-600">Choose the CO of every question (for 21 to 25, of each option). For a 12-mark option you can split it into parts, for example 4 + 8.</p>
              <PatternEditor key={JSON.stringify(toPattern(exam))} offeringId={offeringId} type={type} canEdit={canEdit} initial={toPattern(exam)} coCodes={d.coCodes} others={others} />
            </section>
          )}

          <section className="space-y-2">
            <h2 className="text-base font-semibold">b) Marks</h2>
            {!questionWise ? (
              <TotalOnlyGrid offeringId={offeringId} type={type} canEdit={canEdit} students={d.students} totals={d.totals} initialAbsent={d.absentIds} />
            ) : !patternOk ? (
              <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Marks entry opens when the question pattern above is complete and saved.</p>
            ) : (
              <>
                {canEdit && <MarksUpload offeringId={offeringId} type={type} />}
                <MarksGrid key={exam.id + columns.map((c) => c.subPartId + c.max + c.co).join()} offeringId={offeringId} type={type} canEdit={canEdit} columns={columns}
                  questions={d.input.questions} students={d.students} initialMarks={d.marksByStudent} initialAbsent={d.absentIds} />
              </>
            )}
          </section>

          {questionWise && patternOk && (
            <section className="space-y-2">
              <h2 className="text-base font-semibold">c) Result of this exam</h2>
              {both.length > 0 && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{new Set(both.map((b) => b.studentId)).size} student(s) have marks in both options of an either/or question. Fix them before using this exam: this step is not complete.</p>}
              <div className="card overflow-x-auto p-0">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr><th className="px-3 py-2">CO</th><th>Maximum marks</th><th>Students counted</th><th>Students at {d.thresholds.studentCoPct}% or more</th><th>Class %</th></tr></thead>
                  <tbody>
                    {d.coCodes.map((co) => {
                      const r = coOf(co); const g = d.range[co];
                      return (
                        <tr key={co} className="border-t border-slate-100">
                          <td className="px-3 py-1.5 font-medium">{co}</td>
                          <td>{g ? (g.min === g.max ? g.max : `${g.min}–${g.max}`) : "–"}</td>
                          <td>{r?.eligible ?? 0}</td><td>{r?.above ?? 0}</td>
                          <td>{r?.classPct == null ? "No data" : `${r.classPct.toFixed(1)}%`}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">{d.result.excludedStudents.length} student(s) not counted (absent or no marks yet). The final CO attainment combines all conducted exams in Step 6.</p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
