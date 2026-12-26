"use client";

import { useState, useTransition } from "react";
import { saveEntry } from "@/app/actions/coursefile";

type Row = { studentId: string; regNo: string; name: string; arrears: number; mark: string; problem: string; guidance: string; action: string };
type Opt = { problems: string[]; guidance: string[]; actions: string[] };

/** Mentoring record of the slow learners of one exam: problem, guidance, action. Starts from a suggestion; the faculty edits. */
export function ActionPlan({ offeringId, exam, label, rows, opts, canEdit }: { offeringId: string; exam: string; label: string; rows: Row[]; opts: Opt; canEdit: boolean }) {
  const [v, setV] = useState(rows);
  const [date, setDate] = useState("");
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>();
  const [pending, start] = useTransition();
  const set = (i: number, k: "problem" | "guidance" | "action", x: string) => setV(v.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
  const save = () => start(async () => setMsg(await saveEntry(offeringId, "MENTOR", exam, Object.fromEntries(v.map((r) => [r.studentId, { problem: r.problem, guidance: r.guidance, action: r.action }])))));
  const base = `/courses/${offeringId}/learners/download?exam=${exam}`;
  return (
    <div>
      <datalist id="dl-problems">{opts.problems.map((o) => <option key={o} value={o} />)}</datalist>
      <datalist id="dl-guidance">{opts.guidance.map((o) => <option key={o} value={o} />)}</datalist>
      <datalist id="dl-actions">{opts.actions.map((o) => <option key={o} value={o} />)}</datalist>
      <p className="text-sm text-slate-600">{v.length} slow learner(s) of {label} (by the mark in the test). The problem, guidance and action are suggested from the mark and arrears. Pick from the list or type your own, then save. These go into the Slow Learners Mentoring Record for the course file.</p>
      <div className="mt-3 overflow-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-200 text-left text-slate-600"><th className="px-2 py-1.5">Reg. no.</th><th className="px-2 py-1.5">Name</th><th className="px-2 py-1.5 text-center">Mark</th><th className="px-2 py-1.5">Problem faced</th><th className="px-2 py-1.5">Guidance given</th><th className="px-2 py-1.5">Action taken</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {v.map((r, i) => (
              <tr key={r.studentId}>
                <td className="px-2 py-1 whitespace-nowrap">{r.regNo}</td><td className="px-2 py-1">{r.name}{r.arrears ? <span className="ml-1 text-xs text-slate-500">({r.arrears} arrears)</span> : null}</td><td className="px-2 py-1 text-center">{r.mark}</td>
                {(["problem", "guidance", "action"] as const).map((k) => (
                  <td key={k} className="px-2 py-1"><input className="field min-w-44 py-1" list={k === "problem" ? "dl-problems" : k === "guidance" ? "dl-guidance" : "dl-actions"} value={r[k]} disabled={!canEdit} aria-label={`${k} of ${r.regNo}`} onChange={(e) => set(i, k, e.target.value)} /></td>
                ))}
              </tr>
            ))}
            {v.length === 0 && <tr><td colSpan={6} className="px-2 py-3 text-slate-500">No slow learners for this exam.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        {canEdit && <button className="btn" onClick={save} disabled={pending || v.length === 0}>{pending ? "Saving…" : "Save action plan"}</button>}
        <a className="btn-light" href={`${base}&btn=mentoring`}>Download mentoring record (Word)</a>
        <label className="text-sm">Parents meeting date <input type="date" className="field mt-1" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <a className="btn-light" href={`${base}&btn=parents&date=${date}`}>Download parents' letters (Word)</a>
      </div>
      <p className="mt-2 text-xs text-slate-500">Save before downloading, so the Word file has your latest text. The letters are the parent's acknowledgement for the parents meeting, one page per student, for the parents to sign.</p>
      {msg?.error && <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{msg.error}</p>}
      {msg?.ok && <p role="status" className="mt-2 text-sm text-green-700">{msg.ok}</p>}
    </div>
  );
}
