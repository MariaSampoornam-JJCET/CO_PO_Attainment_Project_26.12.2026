"use client";

import { useState, useActionState } from "react";
import { saveDepartmentProfile } from "@/app/actions/department";

export function ProfileForm(p: { vision: string; missions: string; peos: string }) {
  const [state, action, saving] = useActionState(saveDepartmentProfile, undefined);
  // controlled, so the text stays in the boxes after saving
  const [v, setV] = useState(p);
  const box = (name: keyof typeof p, label: string, hint: string, rows: number) => (
    <label className="block text-sm font-medium">{label}
      <span className="ml-2 font-normal text-slate-500">{hint}</span>
      <textarea name={name} rows={rows} className="field mt-1" value={v[name]} onChange={(e) => setV({ ...v, [name]: e.target.value })} />
    </label>
  );
  return (
    <form action={action} className="card mt-6 space-y-4">
      {box("vision", "Vision", "", 3)}
      {box("missions", "Mission", "one statement on each line (M1, M2 ...)", 7)}
      {box("peos", "Programme Educational Objectives (PEOs)", "one on each line (PEO1, PEO2 ...)", 7)}
      <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
      {state?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-green-700">{state.ok}</p>}
    </form>
  );
}
