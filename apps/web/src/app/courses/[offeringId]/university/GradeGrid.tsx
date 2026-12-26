"use client";

import { useActionState, useState, useTransition } from "react";
import { parseGradeUpload, saveGrades } from "@/app/actions/university";

type S = { id: string; regNo: string; name: string };

export function GradeGrid({ offeringId, students, initial, grades, canEdit }: { offeringId: string; students: S[]; initial: Record<string, string>; grades: string[]; canEdit: boolean }) {
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>();
  const [pending, start] = useTransition();
  const [up, upAction, reading] = useActionState(parseGradeUpload.bind(null, offeringId), undefined);

  const apply = () => {
    if (!up?.rows) return;
    const byReg = new Map(students.map((s) => [s.regNo.toUpperCase(), s.id]));
    const next = { ...values };
    for (const r of up.rows) { const id = byReg.get(r.regNo.toUpperCase()); if (id) next[id] = r.grade; }
    setValues(next);
    setMsg({ ok: `${up.rows.length} grade${up.rows.length === 1 ? "" : "s"} filled in. Press Save grades to keep them.` });
  };
  const save = () => start(async () => setMsg(await saveGrades(offeringId, students.map((s) => ({ studentId: s.id, grade: values[s.id] ?? "" })))));
  const filled = students.filter((s) => values[s.id]).length;

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="card">
          <p className="text-sm font-medium">Upload the grades from Excel</p>
          <p className="mt-1 text-sm text-slate-600">Download the template, fill the Grade column, upload it, then check and save. Leave a grade blank if the result is not out yet.</p>
          <form action={upAction} className="mt-2 flex flex-wrap items-end gap-3">
            <a className="btn-light" href={`/courses/${offeringId}/university/template`}>Download template</a>
            <input name="file" type="file" accept=".xlsx,.csv" className="field max-w-xs" />
            <button className="btn-light" disabled={reading}>{reading ? "Reading…" : "Read the file"}</button>
          </form>
          {up?.error && <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{up.error}</p>}
          {up?.errors && up.errors.length > 0 && <ul className="mt-2 list-disc pl-5 text-sm text-red-700">{up.errors.slice(0, 15).map((e, i) => <li key={i}>Row {e.row}: {e.message}</li>)}</ul>}
          {up?.rows && <div className="mt-2 text-sm"><p>{up.rows.length} grade{up.rows.length === 1 ? "" : "s"} found.</p>{up.rows.length > 0 && <button className="btn mt-2" onClick={apply}>Put these into the table below</button>}</div>}
        </div>
      )}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600">{filled} of {students.length} students have a grade.</p>
          {canEdit && <button className="btn" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save grades"}</button>}
        </div>
        {msg?.error && <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{msg.error}</p>}
        {msg?.ok && <p role="status" className="mt-2 text-sm text-green-700">{msg.ok}</p>}
        <div className="mt-3 max-h-[28rem] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white"><tr className="border-b border-slate-200 text-left text-slate-600"><th className="px-2 py-1.5">Register number</th><th className="px-2 py-1.5">Name</th><th className="px-2 py-1.5">Grade</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="px-2 py-1">{s.regNo}</td>
                  <td className="px-2 py-1">{s.name}</td>
                  <td className="px-2 py-1">
                    {canEdit ? (
                      <select className="field w-28 py-1" aria-label={`Grade of ${s.regNo}`} value={values[s.id] ?? ""} onChange={(e) => setValues({ ...values, [s.id]: e.target.value })}>
                        <option value="">Pending</option>
                        {grades.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    ) : (values[s.id] || "Pending")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
