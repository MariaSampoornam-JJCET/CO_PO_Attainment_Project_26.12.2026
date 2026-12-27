"use client";

import { useState, useTransition } from "react";
import { removeVisit, saveVisit } from "@/app/actions/coursefile";
import type { Visit } from "@/lib/openhour";
import { Note, type Msg } from "./Shared";

type S = { id: string; regNo: string; name: string };
const pad = (n: number) => String(n).padStart(2, "0");
const blank = (): Visit => ({ date: "", time: "", studentIds: [], topic: "", doubt: "", clarification: "", material: "" });
const now = () => { const d = new Date(); return { ...blank(), date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }; };

export function OpenHours({ offeringId, visits, students, canEdit }: { offeringId: string; visits: Record<string, Visit>; students: S[]; canEdit: boolean }) {
  const [v, setV] = useState<Visit>(blank);
  const [id, setId] = useState("");
  const [find, setFind] = useState("");
  const [removing, setRemoving] = useState("");
  const [msg, setMsg] = useState<Msg>();
  const [pending, start] = useTransition();
  const set = (p: Partial<Visit>) => setV((x) => ({ ...x, ...p }));
  const reset = () => { setV(blank()); setId(""); setFind(""); };
  const save = () => start(async () => { const r = await saveVisit(offeringId, id, v); setMsg(r); if (r.ok) reset(); });
  const remove = (k: string) => start(async () => { setMsg(await removeVisit(offeringId, k)); setRemoving(""); if (k === id) reset(); });
  const list = Object.entries(visits).sort(([, a], [, b]) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  const names = (ids: string[]) => students.filter((s) => ids.includes(s.id)).map((s) => `${s.regNo} ${s.name}`).join(", ");
  const q = find.trim().toLowerCase();
  const shown = students.filter((s) => !q || `${s.regNo} ${s.name}`.toLowerCase().includes(q) || v.studentIds.includes(s.id));
  const area = (label: string, k: "doubt" | "clarification") => (
    <label className="block text-sm font-medium">{label}<textarea className="field mt-1 h-20" maxLength={600} value={v[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>
  );
  return (
    <div className="space-y-4">
      {canEdit && (
        <section className="card">
          <h3 className="text-sm font-semibold">{id ? "Change the visit" : "New visit"}</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">Date<input type="date" className="field mt-1" value={v.date} onChange={(e) => set({ date: e.target.value })} /></label>
            <label className="block text-sm font-medium">Time<input type="time" className="field mt-1" value={v.time} onChange={(e) => set({ time: e.target.value })} /></label>
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-medium">Students ({v.studentIds.length} ticked)</legend>
              <input className="field mt-1" placeholder="Search by register number or name" aria-label="Search students" value={find} onChange={(e) => setFind(e.target.value)} />
              <div className="mt-1 max-h-40 overflow-auto rounded-md border border-slate-200 p-2">
                {shown.map((s) => <label key={s.id} className="flex items-center gap-2 py-0.5 text-sm"><input type="checkbox" checked={v.studentIds.includes(s.id)} onChange={(e) => set({ studentIds: e.target.checked ? [...v.studentIds, s.id] : v.studentIds.filter((x) => x !== s.id) })} />{s.regNo} {s.name}</label>)}
              </div>
            </fieldset>
            <label className="block text-sm font-medium sm:col-span-2">Unit or topic<input className="field mt-1" maxLength={200} value={v.topic} onChange={(e) => set({ topic: e.target.value })} /></label>
            {area("Doubt raised", "doubt")}{area("How it was cleared", "clarification")}
            <label className="block text-sm font-medium sm:col-span-2">Material given <span className="font-normal text-slate-500">(optional)</span><input className="field mt-1" maxLength={300} value={v.material} onChange={(e) => set({ material: e.target.value })} /></label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn" onClick={save} disabled={pending}>{pending ? "Saving…" : id ? "Save changes" : "Add visit"}</button>
            <button type="button" className="btn-light" onClick={() => setV((x) => ({ ...x, date: now().date, time: now().time }))}>Use date and time now</button>
            {id && <button type="button" className="btn-light" onClick={reset}>Cancel</button>}
          </div>
          <Note m={msg} />
        </section>
      )}
      <section className="card">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-sm font-semibold">Visits this semester ({list.length})</h3>
          <a className="btn-light ml-auto" href={`/courses/${offeringId}/file/download?btn=openhour`}>Download semester report (Word)</a>
        </div>
        {list.length === 0 ? <p className="mt-2 text-sm text-slate-600">No visits yet.</p> : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-slate-600"><tr>{["Date", "Students", "Topic", "Doubt", "Clarification", ""].map((t, i) => <th key={i} className="px-2 py-1.5">{t}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100 align-top">
                {list.map(([k, x]) => (
                  <tr key={k}>
                    <td className="whitespace-nowrap px-2 py-1.5">{x.date.split("-").reverse().join(".")}<div className="text-xs text-slate-500">{x.time}</div></td>
                    <td className="px-2 py-1.5">{names(x.studentIds)}</td><td className="px-2 py-1.5">{x.topic}</td><td className="px-2 py-1.5">{x.doubt}</td><td className="px-2 py-1.5">{x.clarification}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">
                      {canEdit && <>
                        <button className="mr-2 text-indigo-700 underline" onClick={() => { setId(k); setV(x); setMsg(undefined); }}>Edit</button>
                        {removing === k ? <button className="text-red-700 underline" disabled={pending} onClick={() => remove(k)}>Confirm remove</button> : <button className="text-red-700 underline" onClick={() => setRemoving(k)}>Remove</button>}
                      </>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
