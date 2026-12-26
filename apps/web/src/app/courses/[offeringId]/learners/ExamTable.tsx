"use client";

import { useState, useTransition } from "react";
import { saveRetest } from "@/app/actions/learners";

type Row = { studentId: string; regNo: string; name: string; arrears: number; total: number | null; original: number | null; effective: number | null; retest: number | null; performance: string; category: string };
const f = (n: number | null) => (n === null ? "-" : Number.isInteger(n) ? String(n) : n.toFixed(1));

export function ExamTable({ offeringId, type, maxMarks, rows, canEdit }: { offeringId: string; type: string; maxMarks: number; rows: Row[]; canEdit: boolean }) {
  const [filter, setFilter] = useState<"all" | "slow" | "fast">("all");
  const [retest, setRetest] = useState<Record<string, string>>(Object.fromEntries(rows.map((r) => [r.studentId, r.retest === null ? "" : String((r.retest / 100) * maxMarks)])));
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>();
  const [pending, start] = useTransition();
  const shown = rows.filter((r) => filter === "all" || (filter === "slow" ? r.category === "Slow Learner" : r.category === "Fast Learner"));
  const save = () => start(async () => setMsg(await saveRetest(offeringId, type, rows.map((r) => ({ studentId: r.studentId, value: retest[r.studentId] ?? "" })))));
  const tone = (c: string) => (c === "Slow Learner" ? "text-red-700" : c === "Fast Learner" ? "text-green-700" : "text-slate-500");

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm">Show <select className="field ml-1 inline-block w-auto py-1" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}><option value="all">All students</option><option value="slow">Slow learners</option><option value="fast">Fast learners</option></select></label>
        <a className="btn-light" href={`?tab=${type}&print=slow`}>Print slow-learner list</a>
        <a className="btn-light" href={`?tab=${type}&print=fast`}>Print fast-learner list</a>
        {canEdit && <button className="btn ml-auto" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save retest marks"}</button>}
      </div>
      {msg?.error && <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{msg.error}</p>}
      {msg?.ok && <p role="status" className="mt-2 text-sm text-green-700">{msg.ok} The lists update when you reload the page.</p>}
      <div className="mt-3 max-h-[30rem] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white"><tr className="border-b border-slate-200 text-left text-slate-600">
            <th className="px-2 py-1.5">Sl.</th><th className="px-2 py-1.5">Register number</th><th className="px-2 py-1.5">Name</th><th className="px-2 py-1.5 text-center">Arrears</th>
            <th className="px-2 py-1.5 text-center">Marks (/{maxMarks})</th><th className="px-2 py-1.5 text-center">Retest</th><th className="px-2 py-1.5">Performance</th><th className="px-2 py-1.5">Category</th>
          </tr></thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((r, i) => (
              <tr key={r.studentId}>
                <td className="px-2 py-1">{i + 1}</td><td className="px-2 py-1">{r.regNo}</td><td className="px-2 py-1">{r.name}</td><td className="px-2 py-1 text-center">{r.arrears}</td>
                <td className="px-2 py-1 text-center">{f(r.total)}</td>
                <td className="px-2 py-1 text-center">
                  {canEdit ? <input type="number" min={0} max={maxMarks} step="0.5" className="field w-20 py-1 text-center" aria-label={`Retest mark of ${r.regNo}`} value={retest[r.studentId] ?? ""} onChange={(e) => setRetest({ ...retest, [r.studentId]: e.target.value })} /> : retest[r.studentId] || "-"}
                </td>
                <td className="px-2 py-1">{r.performance}</td><td className={`px-2 py-1 font-medium ${tone(r.category)}`}>{r.category}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
