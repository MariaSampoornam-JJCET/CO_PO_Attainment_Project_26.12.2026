"use client";

import { useState, useTransition } from "react";
import { saveAssignmentMarks } from "@/app/actions/learners";

type S = { studentId: string; regNo: string; name: string };

export function AssignmentGrid({ offeringId, no, students, initial, canEdit }: { offeringId: string; no: number; students: S[]; initial: Record<string, number>; canEdit: boolean }) {
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(students.map((s) => [s.studentId, initial[s.studentId] === undefined ? "" : String(initial[s.studentId])])));
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>();
  const [pending, start] = useTransition();
  const save = () => start(async () => setMsg(await saveAssignmentMarks(offeringId, no, students.map((s) => ({ studentId: s.studentId, value: v[s.studentId] ?? "" })))));
  const done = students.filter((s) => (v[s.studentId] ?? "") !== "").length;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-slate-600">{done} of {students.length} marks entered (out of 10).</p>
        <a className="btn-light" href={`/courses/${offeringId}/learners/download?btn=assignment-${no}`}>Download marks sheet (Word)</a>
        {canEdit && <button className="btn ml-auto" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save marks"}</button>}
      </div>
      {msg?.error && <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{msg.error}</p>}
      {msg?.ok && <p role="status" className="mt-2 text-sm text-green-700">{msg.ok}</p>}
      <div className="mt-3 max-h-[28rem] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white"><tr className="border-b border-slate-200 text-left text-slate-600"><th className="px-2 py-1.5">Sl.</th><th className="px-2 py-1.5">Register number</th><th className="px-2 py-1.5">Name</th><th className="px-2 py-1.5 text-center">Marks (/10)</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {students.map((s, i) => (
              <tr key={s.studentId}><td className="px-2 py-1">{i + 1}</td><td className="px-2 py-1">{s.regNo}</td><td className="px-2 py-1">{s.name}</td>
                <td className="px-2 py-1 text-center">{canEdit ? <input type="number" min={0} max={10} step="0.5" className="field w-20 py-1 text-center" aria-label={`Assignment ${no} mark of ${s.regNo}`} value={v[s.studentId] ?? ""} onChange={(e) => setV({ ...v, [s.studentId]: e.target.value })} /> : v[s.studentId] || "-"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
