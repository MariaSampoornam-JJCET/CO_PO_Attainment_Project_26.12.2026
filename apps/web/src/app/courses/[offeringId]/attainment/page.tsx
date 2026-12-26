import Link from "next/link";
import { loadOffering } from "@/lib/offering";
import { courseAttainment } from "@/lib/attainment";

const f = (n: number | null, d = 2) => (n === null ? "No data" : n.toFixed(d));
const avg = (a: (number | null)[]) => { const v = a.filter((x): x is number => x !== null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };

export default async function AttainmentPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  await loadOffering(offeringId);
  const a = await courseAttainment(offeringId);
  if (a.rows.length === 0)
    return <section className="card"><p className="text-sm">Add the COs first in <Link className="text-indigo-700 underline" href={`/courses/${offeringId}/cos`}>step 2</Link>.</p></section>;

  if (a.seeCount === 0)
    return (
      <section className="card">
        <h2 className="text-base font-semibold">CO attainment</h2>
        <p role="status" className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">CO attainment is calculated after the university result. Enter the grades in <Link className="text-indigo-700 underline" href={`/courses/${offeringId}/university`}>step 5</Link> when they are out. Until then, use the <Link className="text-indigo-700 underline" href={`/courses/${offeringId}/learners`}>learner analysis</Link>.</p>
      </section>
    );

  const reasons = [...new Set(a.rows.flatMap((r) => r.reasons))];
  const empty = a.emptyExams.length > 0;
  const line = (label: string, key: "internal" | "survey" | "directInternal" | "see" | "overall", digits: number, strong = false) => (
    <tr className={strong ? "bg-indigo-50 font-semibold" : ""}>
      <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium">{label}</th>
      {a.rows.map((r) => <td key={r.code} className="px-3 py-2 text-center">{f(r[key], digits)}</td>)}
      <td className="px-3 py-2 text-center">{f(avg(a.rows.map((r) => r[key])), digits)}</td>
    </tr>
  );

  return (
    <div className="space-y-4">
      <section className="card">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold">CO attainment</h2>
          {(reasons.length > 0 || empty) && <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-medium text-amber-900">Provisional</span>}
        </div>
        {empty && (
          <p role="status" className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            No marks entered yet for: <strong>{a.emptyExams.join(", ")}</strong>. These figures use the other exams only and will change when you enter the marks in{" "}
            <Link className="underline" href={`/courses/${offeringId}/internal?exam=${a.emptyExams[0] === "Model" ? "MODEL" : a.emptyExams[0] === "IAT-1" ? "IAT1" : "IAT2"}`}>step 3</Link>.
          </p>
        )}
        {reasons.length > 0 && <p className="mt-1 text-sm text-amber-800">Not final yet: {reasons.join("; ").toLowerCase()}.</p>}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 text-slate-600">
              <th className="px-3 py-2 text-left"> </th>{a.rows.map((r) => <th key={r.code} className="px-3 py-2">{r.code}</th>)}<th className="px-3 py-2">Average</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {line("Internal attainment", "internal", 0)}
              {line("Course end survey", "survey", 0)}
              {line("Direct attainment (internal) = 80% internal + 20% survey", "directInternal", 2)}
              {line("Direct attainment (university result)", "see", 0)}
              {line(`Overall direct attainment = ${Math.round((1 - a.seeWeight) * 100)}% internal + ${Math.round(a.seeWeight * 100)}% university`, "overall", 2, true)}
              {a.hasCoTarget && (
                <>
                  <tr>
                    <th scope="row" className="px-3 py-2 text-left font-medium">CO target ({a.reg.coTargetPct}% of the average mapping)</th>
                    {a.rows.map((r) => <td key={r.code} className="px-3 py-2 text-center">{r.target === null ? "No target" : r.target.toFixed(2)}</td>)}
                    <td />
                  </tr>
                  <tr>
                    <th scope="row" className="px-3 py-2 text-left font-medium">Status</th>
                    {a.rows.map((r) => (
                      <td key={r.code} className={`px-3 py-2 text-center font-medium ${r.attained === null ? "text-slate-400" : r.attained ? "text-green-700" : "text-red-700"}`}>
                        {r.attained === null ? "-" : r.attained ? "Attained" : "Not attained"}
                      </td>
                    ))}
                    <td />
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
        {a.hasCoTarget && a.rows.some((r) => r.target === null) && (
          <p className="mt-2 text-xs text-amber-800">A CO with no PO or PSO mapping has no target. Map it in step 2 if it should have one.</p>
        )}
      </section>

      <section className="card text-sm">
        <h3 className="font-semibold">How each number was calculated</h3>
        <ul className="mt-2 space-y-3">
          {a.rows.map((r) => (
            <li key={r.code}>
              <p className="font-medium">{r.code}</p>
              <ul className="ml-4 list-disc text-slate-700">
                <li>Internal: {r.above} of {r.eligible} students reached {a.t.studentCoPct}% in this CO {r.internalPct === null ? "so there is no result yet" : `= ${r.internalPct.toFixed(1)}% of the class, so level ${r.internal}`} (levels at {a.t.levels.l3}, {a.t.levels.l2} and {a.t.levels.l1}%).</li>
                <li>Survey: {r.surveyPct === null ? "no answers yet" : `${r.surveyPct.toFixed(1)}%, so level ${r.survey}`}.</li>
                <li>Direct (internal) = 0.8 × {f(r.internal, 0)} + 0.2 × {f(r.survey, 0)} = {f(r.directInternal)}{r.survey === null ? " (survey missing, so the internal level is used alone)" : ""}.</li>
                <li>University: {a.seeResult.classPct === null ? "no grades yet" : `${a.seeResult.classPct.toFixed(1)}% of ${a.seeResult.graded} graded students got ${a.reg.seeCutGrade ?? "B"} or above, so level ${a.seeResult.level}`}.</li>
                <li>Overall = {(1 - a.seeWeight).toFixed(2)} × {f(r.directInternal)} + {a.seeWeight.toFixed(2)} × {f(r.see, 0)} = {f(r.overall)}.</li>
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
