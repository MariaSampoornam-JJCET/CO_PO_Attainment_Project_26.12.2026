"use client";

import { useState, useTransition } from "react";
import { saveEntry } from "@/app/actions/coursefile";
import type { Mcq } from "@/lib/mcq";
import { MarksGrid, McqEditor, Note, type Msg } from "./Shared";

export type Session = { topic: string; date: string; students: string; materials: string; activities: string; kLevel: string; views: string; remarks: string; mcqs: Mcq[] };
export const emptySession = (): Session => ({ topic: "", date: "", students: "", materials: "", activities: "", kLevel: "", views: "", remarks: "", mcqs: [] });

export function Flipped({ offeringId, initial, students, marks, canEdit, units }: { offeringId: string; initial: Session[]; students: { id: string; regNo: string; name: string }[]; marks: Parameters<typeof MarksGrid>[0]["initial"]; canEdit: boolean; units: number }) {
  const [s, setS] = useState<Session[]>(Array.from({ length: units }, (_, i) => { const b = { ...emptySession(), ...(initial[i] ?? {}) }; return { ...b, students: b.students || String(students.length) }; }));
  const [open, setOpen] = useState(0);
  const [msg, setMsg] = useState<Msg>();
  const [pending, start] = useTransition();
  const set = (i: number, p: Partial<Session>) => setS(s.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const save = () => start(async () => setMsg(await saveEntry(offeringId, "FLIPPED", "main", s)));
  const dl = (btn: string, n?: number) => `/courses/${offeringId}/file/download?btn=${btn}${n ? `&s=${n}` : ""}`;
  const f = (label: string, k: keyof Session, i: number, area = false) => (
    <label className="block text-sm font-medium">{label}
      {area ? <textarea className="field mt-1 h-20" value={s[i][k] as string} disabled={!canEdit} onChange={(e) => set(i, { [k]: e.target.value })} /> : <input className="field mt-1" value={s[i][k] as string} disabled={!canEdit} onChange={(e) => set(i, { [k]: e.target.value })} type={k === "date" ? "date" : "text"} />}
    </label>
  );
  return (
    <div className="space-y-4">
      <section className="card">
        <h3 className="text-sm font-semibold">Flipped classroom: one topic for each unit</h3>
        <p className="mt-1 text-sm text-slate-600">Fill the session details and the MCQs. The report, the MCQ sheet with the answer key and the evaluation record are made as Word files. Marks are out of 10 for each session.</p>
        <div className="mt-3 flex flex-wrap gap-2">{s.map((x, i) => <button key={i} className={`rounded-full border px-3 py-1 text-sm ${open === i ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white"}`} onClick={() => setOpen(i)}>Session {i + 1}{x.topic ? " ✓" : ""}</button>)}</div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {f("Topic (one unit)", "topic", open)}{f("Date", "date", open)}
          {f("Number of students", "students", open)}{f("Knowledge level delivered (for example Understand - K2, Apply - K3)", "kLevel", open)}
          <div className="sm:col-span-2">{f("Materials provided (links)", "materials", open)}</div>
          <div className="sm:col-span-2">{f("Activities performed", "activities", open, true)}</div>
          <div className="sm:col-span-2">{f("Remarks about the session", "remarks", open, true)}</div>
          <div className="sm:col-span-2">{f("Any other views", "views", open, true)}</div>
        </div>
        <h4 className="mt-4 text-sm font-semibold">MCQs of session {open + 1} <span className="font-normal text-slate-500">({s[open].mcqs.length})</span></h4>
        <McqEditor value={s[open].mcqs} onChange={(m) => set(open, { mcqs: m })} canEdit={canEdit} />
        <div className="mt-4 flex flex-wrap gap-2">
          {canEdit && <button className="btn" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save sessions"}</button>}
          <a className="btn-light" href={dl("flipped-report")}>Download reports, all sessions (Word)</a>
          <a className="btn-light" href={dl("flipped-mcq", open + 1)}>Download MCQs of session {open + 1} (Word)</a>
        </div>
        <p className="mt-1 text-xs text-slate-500">Save before downloading. A public quiz link with automatic grading comes next.</p>
        <Note m={msg} />
      </section>
      <section className="card">
        <h3 className="text-sm font-semibold">Flipped class marks</h3>
        <div className="mt-2"><MarksGrid offeringId={offeringId} kind="FLIPPED" cols={s.map((_, i) => ({ slot: i + 1, label: `Session ${i + 1}` }))} students={students} initial={marks} canEdit={canEdit} summary="sum" summaryLabel={`Total (${units * 10})`} /></div>
        <div className="mt-3 flex flex-wrap gap-2">{s.map((_, i) => <a key={i} className="btn-light" href={dl("flipped-eval", i + 1)}>Evaluation record, session {i + 1}</a>)}<a className="btn-light" href={dl("flipped-total")}>Consolidated marks (Word)</a></div>
      </section>
    </div>
  );
}
