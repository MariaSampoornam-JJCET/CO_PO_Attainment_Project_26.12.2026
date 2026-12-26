"use client";

import { useActionState, useState, useTransition } from "react";
import { createFaculty, resetFacultyPassword, setFacultyActive, type FacultyState } from "@/app/actions/faculty";

type Row = { id: string; name: string; email: string; designation: string; active: boolean; mustChangePassword: boolean; lastLoginAt: string | null };

function TempPassword({ state }: { state: FacultyState }) {
  if (!state?.tempPassword) return null;
  return (
    <div role="status" className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm">
      <p className="font-medium">{state.ok}</p>
      <p className="mt-1">Give these details to the faculty member. <strong>The password is shown only once.</strong></p>
      <p className="mt-2">Email: <code className="rounded bg-white px-1">{state.email}</code></p>
      <p>Temporary password: <code className="rounded bg-white px-1 font-semibold">{state.tempPassword}</code></p>
    </div>
  );
}

export function FacultyManager({ faculty }: { faculty: Row[] }) {
  const [createState, createAction, creating] = useActionState(createFaculty, undefined);
  const [resetState, setResetState] = useState<FacultyState>();
  const [pending, start] = useTransition();

  return (
    <div className="mt-6 space-y-6">
      <form action={createAction} className="card grid gap-4 sm:grid-cols-4">
        <label className="text-sm font-medium sm:col-span-1">Name
          <input name="name" required className="field mt-1" />
        </label>
        <label className="text-sm font-medium sm:col-span-1">College email
          <input name="email" type="email" required className="field mt-1" />
        </label>
        <label className="text-sm font-medium sm:col-span-1">Designation
          <input name="designation" defaultValue="Assistant Professor" className="field mt-1" />
        </label>
        <div className="flex items-end"><button className="btn w-full" disabled={creating}>{creating ? "Creating…" : "Create account"}</button></div>
        {createState?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-4">{createState.error}</p>}
        <div className="sm:col-span-4"><TempPassword state={createState} /></div>
      </form>

      <TempPassword state={resetState} />
      {resetState?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{resetState.error}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr><th className="px-4 py-2">Name</th><th className="px-4 py-2">Email</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Last login</th><th className="px-4 py-2" /></tr>
          </thead>
          <tbody>
            {faculty.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No faculty accounts yet. Create the first one above.</td></tr>}
            {faculty.map((f) => (
              <tr key={f.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-2"><div className="font-medium">{f.name}</div><div className="text-xs text-slate-500">{f.designation}</div></td>
                <td className="px-4 py-2">{f.email}</td>
                <td className="px-4 py-2">{f.active ? (f.mustChangePassword ? "Active (new password pending)" : "Active") : <span className="text-red-600">Disabled</span>}</td>
                <td className="px-4 py-2 text-slate-500">{f.lastLoginAt ? new Date(f.lastLoginAt).toLocaleString("en-IN") : "Never"}</td>
                <td className="flex justify-end gap-2 px-4 py-2">
                  <button className="btn-light" disabled={pending} onClick={() => start(async () => setResetState(await resetFacultyPassword(f.id)))}>Reset password</button>
                  <button className="btn-light" disabled={pending} onClick={() => start(async () => { await setFacultyActive(f.id, !f.active); })}>{f.active ? "Disable" : "Enable"}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
