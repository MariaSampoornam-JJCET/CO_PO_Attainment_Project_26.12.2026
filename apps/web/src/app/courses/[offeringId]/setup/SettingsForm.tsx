"use client";

import { useActionState } from "react";
import { updateSettings } from "@/app/actions/course";

type V = { internalPct: number; seeMethod: string; studentCoPct: number; levels: { l3: number; l2: number; l1: number }; learner: { bright: number; weak: number; fast: number }; poTargetPct: number };

function Num({ name, label, value, disabled, hint }: { name: string; label: string; value: number; disabled: boolean; hint?: string }) {
  return (
    <label className="block text-sm font-medium">{label}
      <input name={name} type="number" step="any" defaultValue={value} disabled={disabled} className="field mt-1" />
      {hint && <span className="mt-0.5 block text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  );
}

export function SettingsForm({ offeringId, canEdit, values: v, regulationCode }: { offeringId: string; canEdit: boolean; values: V; regulationCode: string }) {
  const [state, action, pending] = useActionState(updateSettings.bind(null, offeringId), undefined);
  const d = !canEdit;
  return (
    <form action={action} className="mt-4 space-y-5">
      <div>
        <h3 className="text-sm font-semibold">Internal : University weight</h3>
        <div className="mt-2 grid gap-4 sm:grid-cols-3">
          <Num name="internalPct" label="Internal share (%)" value={v.internalPct} disabled={d} hint="40 means 40 : 60. The university share is the rest (100 minus this). Use 20 for 20 : 80." />
          {regulationCode === "R2025" && (
            <label className="block text-sm font-medium">University result method
              <select name="seeMethod" defaultValue={v.seeMethod} disabled={d} className="field mt-1">
                <option value="GRADE">Grades only (today)</option>
                <option value="QUESTION_WISE">Question-wise marks (when available)</option>
              </select>
            </label>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-500">Internal and course end survey are always combined 80 : 20. That is fixed.</p>
      </div>
      <div>
        <h3 className="text-sm font-semibold">Attainment limits</h3>
        <div className="mt-2 grid gap-4 sm:grid-cols-3">
          <Num name="studentCoPct" label="A student attains a CO at (%)" value={v.studentCoPct} disabled={d} />
          <Num name="l3" label="Class Level 3 when students attaining ≥ (%)" value={v.levels.l3} disabled={d} />
          <Num name="l2" label="Level 2 ≥ (%)" value={v.levels.l2} disabled={d} />
          <Num name="l1" label="Level 1 ≥ (%)" value={v.levels.l1} disabled={d} />
          <Num name="poTargetPct" label="PO target (% of the PO maximum)" value={v.poTargetPct} disabled={d} />
        </div>
      </div>
      <div>
        <h3 className="text-sm font-semibold">Slow / fast learner limits</h3>
        <div className="mt-2 grid gap-4 sm:grid-cols-3">
          <Num name="bright" label="Bright when marks are above" value={v.learner.bright} disabled={d} />
          <Num name="weak" label="Weak when marks are below" value={v.learner.weak} disabled={d} hint="Between the two limits is Average." />
          <Num name="fast" label="Fast learner at or above" value={v.learner.fast} disabled={d} hint="Below this is a Slow learner." />
        </div>
      </div>
      {canEdit && (
        <div className="flex items-center gap-3"><button className="btn" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button>
          {state?.ok && <span role="status" className="text-sm text-green-700">{state.ok}</span>}</div>
      )}
      {state?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
