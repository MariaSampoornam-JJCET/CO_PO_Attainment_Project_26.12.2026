"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { addStudents, previewStudents, removeStudent, type AddState } from "@/app/actions/students";

type S = { id: string; regNo: string; name: string; arrears: number };

export function StudentManager({ offeringId, canEdit, students }: { offeringId: string; canEdit: boolean; students: S[] }) {
  const [preview, previewAction, previewing] = useActionState(previewStudents.bind(null, offeringId), undefined);
  const [result, setResult] = useState<AddState>();
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState("");
  const rows = preview?.rows ?? [];
  const errors = preview?.errors ?? [];
  const shown = students.filter((s) => (s.regNo + " " + s.name).toLowerCase().includes(filter.toLowerCase()));

  return (
    <div className="mt-4 space-y-4">
      {canEdit && (
        <>
          <form action={previewAction} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium">Upload .xlsx or .csv
                <input name="file" type="file" accept=".xlsx,.csv" className="field mt-1" />
              </label>
              <a href={`/courses/${offeringId}/students/template`} className="mt-1 inline-block text-sm text-indigo-700 hover:underline">Download the template</a>
            </div>
            <label className="block text-sm font-medium">…or paste from Excel
              <textarea name="pasted" rows={3} placeholder={"962024205001\tAsha\n962024205002\tBala"} className="field mt-1 font-mono" />
            </label>
            <div className="sm:col-span-2"><button className="btn-light" disabled={previewing}>{previewing ? "Reading…" : "Check the list"}</button></div>
          </form>

          {preview?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{preview.error}</p>}

          {preview && !preview.error && (
            <div className="rounded-md border border-slate-200 p-4">
              <p className="text-sm"><strong>{rows.length}</strong> student{rows.length === 1 ? "" : "s"} ready to add{errors.length > 0 && <>, <strong className="text-red-700">{errors.length}</strong> row{errors.length === 1 ? "" : "s"} will be skipped</>}.</p>
              {errors.length > 0 && (
                <ul className="mt-2 max-h-40 list-disc overflow-auto pl-5 text-sm text-red-700">
                  {errors.map((e, i) => <li key={i}>Row {e.row}: {e.message}</li>)}
                </ul>
              )}
              {rows.length > 0 && (
                <>
                  <div className="mt-3 max-h-48 overflow-auto rounded border border-slate-100">
                    <table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="px-3 py-1">Row</th><th className="px-3 py-1">Register number</th><th className="px-3 py-1">Name</th><th className="px-3 py-1">Arrears</th></tr></thead>
                      <tbody>{rows.slice(0, 200).map((r) => <tr key={r.row} className="border-t border-slate-100"><td className="px-3 py-1">{r.row}</td><td className="px-3 py-1">{r.regNo}</td><td className="px-3 py-1">{r.name}</td><td className="px-3 py-1">{r.arrears}</td></tr>)}</tbody></table>
                  </div>
                  <button className="btn mt-3" disabled={pending} onClick={() => start(async () => setResult(await addStudents(offeringId, rows.map(({ regNo, name, arrears }) => ({ regNo, name, arrears })))))}>
                    Add {rows.length} student{rows.length === 1 ? "" : "s"}
                  </button>
                </>
              )}
            </div>
          )}
          {result?.ok && <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{result.ok}</p>}
          {result?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{result.error}</p>}
        </>
      )}

      {students.length > 0 && (
        <div>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search by register number or name" className="field mb-2 max-w-sm" aria-label="Search students" />
          <div className="max-h-96 overflow-auto rounded border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-50 text-slate-600"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Register number</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Arrears</th><th /></tr></thead>
              <tbody>
                {shown.map((s, i) => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 text-slate-500">{i + 1}</td><td className="px-3 py-1.5">{s.regNo}</td><td className="px-3 py-1.5">{s.name}</td><td className="px-3 py-1.5">{s.arrears}</td>
                    <td className="px-3 py-1.5 text-right">{canEdit && <button className="text-sm text-red-700 hover:underline" disabled={pending}
                      onClick={() => { if (confirm(`Remove ${s.regNo} (${s.name})? Their marks in this course are removed too.`)) start(async () => setResult(await removeStudent(offeringId, s.id))); }}>Remove</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {students.length > 0 && <p className="text-sm text-slate-600">Next: <Link href={`/courses/${offeringId}/cos`} className="font-medium text-indigo-700 hover:underline">2. COs and CO-PO matrix</Link></p>}
    </div>
  );
}
