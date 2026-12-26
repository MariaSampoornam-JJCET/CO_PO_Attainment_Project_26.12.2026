"use client";

import { useActionState } from "react";
import { updateCourseDetails } from "@/app/actions/course";

type V = { code: string; name: string; academicYear: string; semesterType: string; yearSem: string; section: string; batch: string };

export function DetailsForm({ offeringId, canEdit, values }: { offeringId: string; canEdit: boolean; values: V }) {
  const [state, action, pending] = useActionState(updateCourseDetails.bind(null, offeringId), undefined);
  return (
    <form action={action} className="mt-3 grid gap-4 sm:grid-cols-3">
      <label className="block text-sm font-medium">Course code
        <input value={values.code} disabled className="field mt-1 bg-slate-100" readOnly />
      </label>
      <label className="block text-sm font-medium sm:col-span-2">Course name
        <input name="name" defaultValue={values.name} disabled={!canEdit} className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">Academic year
        <input name="academicYear" defaultValue={values.academicYear} disabled={!canEdit} className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">Semester
        <select name="semesterType" defaultValue={values.semesterType} disabled={!canEdit} className="field mt-1"><option value="ODD">Odd</option><option value="EVEN">Even</option></select>
      </label>
      <label className="block text-sm font-medium">Year / Semester
        <input name="yearSem" defaultValue={values.yearSem} disabled={!canEdit} className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">Section
        <input name="section" defaultValue={values.section} disabled={!canEdit} className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">Batch
        <input name="batch" defaultValue={values.batch} disabled={!canEdit} className="field mt-1" />
      </label>
      {canEdit && (
        <div className="flex items-end gap-3"><button className="btn" disabled={pending}>{pending ? "Saving…" : "Save details"}</button>
          {state?.ok && <span role="status" className="text-sm text-green-700">{state.ok}</span>}</div>
      )}
      {state?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-3">{state.error}</p>}
    </form>
  );
}
