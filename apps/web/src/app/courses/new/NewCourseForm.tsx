"use client";

import { useActionState } from "react";
import { createCourse } from "@/app/actions/course";

type Opt = { id: string; code?: string; name?: string; shortName?: string };

export function NewCourseForm({ regulations, departments, defaultDepartmentId }: { regulations: Opt[]; departments: Opt[]; defaultDepartmentId: string }) {
  const [state, action, pending] = useActionState(createCourse, undefined);
  return (
    <form action={action} className="card mt-6 grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-medium">Course code
        <input name="code" required placeholder="CS25C07" className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">Course name
        <input name="name" required placeholder="Object Oriented Programming" className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">Regulation
        <select name="regulationId" required className="field mt-1">
          {regulations.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">Department of the class
        <select name="departmentId" defaultValue={defaultDepartmentId} className="field mt-1">
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">Academic year
        <input name="academicYear" required placeholder="2026-27" className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">Semester
        <select name="semesterType" className="field mt-1"><option value="ODD">Odd</option><option value="EVEN">Even</option></select>
      </label>
      <label className="block text-sm font-medium">Year / Semester
        <input name="yearSem" required placeholder="II/III" className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">Section
        <input name="section" required placeholder="IT-A" className="field mt-1" />
      </label>
      <label className="block text-sm font-medium sm:col-span-2">Batch <span className="font-normal text-slate-500">(optional)</span>
        <input name="batch" placeholder="2025" className="field mt-1" />
      </label>
      {state?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2"><button className="btn" disabled={pending}>{pending ? "Creating…" : "Create course"}</button></div>
    </form>
  );
}
