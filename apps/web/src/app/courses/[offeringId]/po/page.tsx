import Link from "next/link";
import { loadOffering } from "@/lib/offering";
import { courseAttainment } from "@/lib/attainment";

const f = (n: number | null | undefined, d = 2) => (n === null || n === undefined ? "-" : n.toFixed(d));

export default async function PoPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  await loadOffering(offeringId);
  const a = await courseAttainment(offeringId);
  if (a.rows.length === 0)
    return <section className="card"><p className="text-sm">Add the COs first in <Link className="text-indigo-700 underline" href={`/courses/${offeringId}/cos`}>step 2</Link>.</p></section>;
  if (a.seeCount === 0)
    return (
      <section className="card">
        <h2 className="text-base font-semibold">PO and PSO attainment</h2>
        <p role="status" className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">PO attainment is calculated after the university result. Enter the grades in <Link className="text-indigo-700 underline" href={`/courses/${offeringId}/university`}>step 5</Link> when they are out.</p>
      </section>
    );
  const provisional = a.rows.some((r) => r.provisional);
  const cols = a.po.filter((p) => p.maxPO !== null); // columns nobody maps to are left out
  const top = Math.max(3, ...cols.map((p) => p.maxPO ?? 0));

  return (
    <div className="space-y-4">
      {cols.length === 0 && <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">No CO is mapped to a PO or PSO yet. Fill the CO-PO matrix in <Link className="underline" href={`/courses/${offeringId}/cos`}>step 2</Link>.</p>}
      <section className="card">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold">PO and PSO attainment</h2>
          {provisional && <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-medium text-amber-900">Provisional</span>}
        </div>
        <p className="mt-1 text-sm text-slate-600">PO attained when the direct attainment is at least {a.t.poTargetPct}% of the PO maximum. Columns with no mapped CO are not shown.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 text-slate-600">
              <th className="px-3 py-2 text-left"> </th>{cols.map((p) => <th key={p.code} className="px-3 py-2">{p.code}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {a.rows.map((r) => (
                <tr key={r.code}>
                  <th scope="row" className="px-3 py-2 text-left font-medium">{r.code} overall × mapping ÷ 3</th>
                  {cols.map((p) => <td key={p.code} className="px-3 py-2 text-center">{f(p.computation[r.code])}</td>)}
                </tr>
              ))}
              <tr className="bg-indigo-50 font-semibold"><th scope="row" className="px-3 py-2 text-left">PO direct attainment</th>{cols.map((p) => <td key={p.code} className="px-3 py-2 text-center">{f(p.directPO)}</td>)}</tr>
              <tr><th scope="row" className="px-3 py-2 text-left font-medium">PO maximum (average mapping)</th>{cols.map((p) => <td key={p.code} className="px-3 py-2 text-center">{f(p.maxPO)}</td>)}</tr>
              <tr><th scope="row" className="px-3 py-2 text-left font-medium">PO target ({a.t.poTargetPct}%)</th>{cols.map((p) => <td key={p.code} className="px-3 py-2 text-center">{f(p.target)}</td>)}</tr>
              <tr>
                <th scope="row" className="px-3 py-2 text-left font-medium">Status</th>
                {cols.map((p) => (
                  <td key={p.code} className={`px-3 py-2 text-center font-medium ${p.attained === null ? "text-slate-400" : p.attained ? "text-green-700" : "text-red-700"}`}>
                    {p.attained === null ? "-" : p.attained ? "Attained" : "Not attained"}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h3 className="text-sm font-semibold">Attainment against target</h3>
        <ul className="mt-3 space-y-2" aria-label="Bar chart of PO attainment against target">
          {cols.map((p) => (
            <li key={p.code} className="flex items-center gap-3 text-sm">
              <span className="w-12 shrink-0 font-medium">{p.code}</span>
              <div className="relative h-5 flex-1 rounded bg-slate-100">
                <div className={`h-5 rounded ${p.attained === false ? "bg-red-400" : "bg-indigo-500"}`} style={{ width: `${((p.directPO ?? 0) / top) * 100}%` }} />
                {p.target !== null && <div className="absolute top-[-3px] h-[26px] w-0.5 bg-slate-900" title={`Target ${p.target.toFixed(2)}`} style={{ left: `${(p.target / top) * 100}%` }} />}
              </div>
              <span className="w-24 shrink-0 text-right text-slate-600">{f(p.directPO)} / {f(p.target)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-500">The black line is the target. Excel download of the 7-step workbook comes in the last stage.</p>
      </section>
    </div>
  );
}
