"use client";

import { useState, useTransition } from "react";
import { saveEntry } from "@/app/actions/coursefile";
import { MarksGrid, Note, type Msg } from "./Shared";

export type Batch = { title: string; abstract: string; progress: string[] };
export type ProjectData = { batches: Record<string, Batch>; byStudent: Record<string, string>; reviewers: string[] };
const WEEKS = ["Week 1: materials collected, topic allotted", "Week 2: discussion and design", "Week 3: implementation", "Week 4: presentation"];

export function Project({ offeringId, initial, students, marks, canEdit }: { offeringId: string; initial: ProjectData; students: { id: string; regNo: string; name: string }[]; marks: Parameters<typeof MarksGrid>[0]["initial"]; canEdit: boolean }) {
  const [batches, setBatches] = useState(initial.batches);
  const [by, setBy] = useState(initial.byStudent);
  const [rev, setRev] = useState([...initial.reviewers, "", "", ""].slice(0, 3));
  const [sel, setSel] = useState(Object.keys(initial.batches)[0] ?? "");
  const [size, setSize] = useState(4);
  const [msg, setMsg] = useState<Msg>();
  const [pending, start] = useTransition();
  const save = () => start(async () => setMsg(await saveEntry(offeringId, "PROJECT", "main", { batches, byStudent: by, reviewers: rev })));
  const setB = (k: string, p: Partial<Batch>) => setBatches({ ...batches, [k]: { ...batches[k], ...p } });
  const autoBatches = () => { // batches of N students in register order
    const nb: Record<string, Batch> = {}; const nby: Record<string, string> = {};
    students.forEach((s, i) => { const k = String(Math.floor(i / size) + 1); nby[s.id] = k; nb[k] ??= batches[k] ?? { title: "", abstract: "", progress: ["", "", "", ""] }; });
    setBatches(nb); setBy(nby); setSel(Object.keys(nb)[0] ?? "");
  };
  const dl = (btn: string, extra = "") => `/courses/${offeringId}/file/download?btn=${btn}${extra}`;
  const keys = Object.keys(batches).sort((a, b) => Number(a) - Number(b));
  return (
    <div className="space-y-4">
      <section className="card">
        <h3 className="text-sm font-semibold">Project based learning: batches and titles</h3>
        <p className="mt-1 text-sm text-slate-600">Students work in batches. Make the batches in register order, then give each batch a title, a short abstract and the weekly progress.</p>
        {canEdit && <div className="mt-2 flex flex-wrap items-end gap-2"><label className="text-sm">Students per batch <input type="number" min={1} max={10} className="field mt-1 w-24" value={size} onChange={(e) => setSize(Math.max(1, Number(e.target.value) || 4))} /></label><button className="btn-light" onClick={autoBatches}>Make batches</button></div>}
        {keys.length > 0 && (
          <div className="mt-3">
            <div className="flex flex-wrap gap-2">{keys.map((k) => <button key={k} className={`rounded-full border px-3 py-1 text-sm ${sel === k ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white"}`} onClick={() => setSel(k)}>Batch {k}{batches[k].title ? " ✓" : ""}</button>)}</div>
            {batches[sel] && (
              <div className="mt-3 grid gap-3">
                <label className="block text-sm font-medium">Title of the project <input className="field mt-1" value={batches[sel].title} disabled={!canEdit} onChange={(e) => setB(sel, { title: e.target.value })} /></label>
                <label className="block text-sm font-medium">Abstract and modules <textarea className="field mt-1 h-24" value={batches[sel].abstract} disabled={!canEdit} onChange={(e) => setB(sel, { abstract: e.target.value })} /></label>
                {WEEKS.map((w, i) => <label key={i} className="block text-sm font-medium">{w}<input className="field mt-1" value={batches[sel].progress[i] ?? ""} disabled={!canEdit} onChange={(e) => setB(sel, { progress: [0, 1, 2, 3].map((k) => (k === i ? e.target.value : batches[sel].progress[k] ?? "")) })} /></label>)}
                <p className="text-sm text-slate-600">Members: {students.filter((s) => by[s.id] === sel).map((s) => s.name).join(", ") || "none"}</p>
              </div>
            )}
          </div>
        )}
        <div className="mt-3 grid gap-3 sm:grid-cols-3">{rev.map((r, i) => <label key={i} className="block text-sm font-medium">Reviewer of review {i + 1}<input className="field mt-1" value={r} disabled={!canEdit} onChange={(e) => setRev(rev.map((x, j) => (j === i ? e.target.value : x)))} placeholder="faculty name" /></label>)}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          {canEdit && <button className="btn" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save project details"}</button>}
          <a className="btn-light" href={dl("project-list")}>Download batches, titles and progress (Word)</a>
          <a className="btn-light" href={dl("project-abstracts")}>Download sample abstracts (Word)</a>
        </div>
        <Note m={msg} />
      </section>
      <section className="card">
        <h3 className="text-sm font-semibold">Review marks (3 reviews, each out of 20)</h3>
        <p className="mt-1 text-sm text-slate-600">The consolidated mark is the average of the three reviews, rounded to the nearest whole number (out of 20). These marks are for the course file only.</p>
        <div className="mt-2"><MarksGrid offeringId={offeringId} kind="PROJECT" cols={[1, 2, 3].map((n) => ({ slot: n, label: `Review ${n}` }))} students={students} initial={marks} canEdit={canEdit} summary="avg" summaryLabel="Consolidated (/20)" /></div>
        <div className="mt-3 flex flex-wrap gap-2">{[1, 2, 3].map((n) => <a key={n} className="btn-light" href={dl("project-review", `&r=${n}`)}>Review {n} sheet</a>)}<a className="btn-light" href={dl("project-total")}>Consolidated marks (Word)</a></div>
      </section>
    </div>
  );
}
