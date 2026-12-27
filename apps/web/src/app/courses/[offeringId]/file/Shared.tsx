"use client";

import { useState, useTransition } from "react";
import { saveActivityMarks } from "@/app/actions/coursefile";
import { parseMcqs, type Mcq } from "@/lib/mcq";
import type { ActivityKind } from "@/lib/coursefile";

export type Msg = { error?: string; ok?: string } | undefined;
export const Note = ({ m }: { m: Msg }) => m?.error ? <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{m.error}</p> : m?.ok ? <p role="status" className="mt-2 text-sm text-green-700">{m.ok}</p> : null;

/** MCQs: edit one by one, or paste a whole set copied from Word / PDF. */
export function McqEditor({ value, onChange, canEdit }: { value: Mcq[]; onChange: (v: Mcq[]) => void; canEdit: boolean }) {
  const [paste, setPaste] = useState("");
  const [msg, setMsg] = useState<Msg>();
  const set = (i: number, p: Partial<Mcq>) => onChange(value.map((q, j) => (j === i ? { ...q, ...p } : q)));
  const read = () => {
    const r = parseMcqs(paste);
    if (r.items.length === 0) return setMsg({ error: "No question was found. Each question needs a number, four options (A to D) and an answer." });
    onChange([...value, ...r.items]);
    setPaste("");
    setMsg(r.problems.length ? { error: `${r.items.length} question(s) added. Left out: ${r.problems.join(" ")}` } : { ok: `${r.items.length} question(s) added. Check them, then save.` });
  };
  return (
    <div>
      {value.map((q, i) => (
        <fieldset key={i} className="mt-3 rounded-md border border-slate-200 p-3">
          <legend className="px-1 text-xs text-slate-500">Question {i + 1}</legend>
          <input className="field" value={q.q} disabled={!canEdit} aria-label={`Question ${i + 1}`} onChange={(e) => set(i, { q: e.target.value })} />
          {q.options.map((o, k) => (
            <label key={k} className="mt-1 flex items-center gap-2 text-sm">
              <input type="radio" name={`ans-${i}-${value.length}`} checked={q.answer === k} disabled={!canEdit} onChange={() => set(i, { answer: k })} aria-label={`Option ${"ABCD"[k]} is the answer`} />
              <span className="w-5 text-slate-500">{"ABCD"[k]})</span>
              <input className="field py-1" value={o} disabled={!canEdit} aria-label={`Option ${"ABCD"[k]} of question ${i + 1}`} onChange={(e) => set(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} />
            </label>
          ))}
          {canEdit && <button type="button" className="mt-2 text-sm text-red-700 underline" onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove question</button>}
        </fieldset>
      ))}
      {canEdit && (
        <div className="mt-3 space-y-2">
          <button type="button" className="btn-light" onClick={() => onChange([...value, { q: "", options: ["", "", "", ""], answer: 0 }])}>Add a question</button>
          <details className="text-sm"><summary className="cursor-pointer text-indigo-700">Paste questions from a Word or PDF file</summary>
            <textarea className="field mt-2 h-40" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"1. Question text\nA) option\nB) option\nC) option\nD) option\nAnswer: B"} aria-label="Pasted questions" />
            <button type="button" className="btn-light mt-1" onClick={read}>Read the pasted questions</button>
          </details>
          <Note m={msg} />
        </div>
      )}
    </div>
  );
}

type S = { id: string; regNo: string; name: string };
/** Marks of several sessions/reviews for every student, with a total or an average. "AB" means absent. */
export function MarksGrid({ offeringId, kind, cols, students, initial, canEdit, summary, summaryLabel }: {
  offeringId: string; kind: ActivityKind; cols: { slot: number; label: string }[]; students: S[]; initial: Record<number, Record<string, { value: number | null; absent: boolean }>>;
  canEdit: boolean; summary: "sum" | "avg"; summaryLabel: string;
}) {
  const max = { FLIPPED: 10, PROJECT: 20, CBS: 10 }[kind];
  const init = (slot: number, id: string) => { const m = initial[slot]?.[id]; return m ? (m.absent ? "AB" : m.value === null ? "" : String(m.value)) : ""; };
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(cols.flatMap((c) => students.map((s) => [`${c.slot}:${s.id}`, init(c.slot, s.id)]))));
  const [msg, setMsg] = useState<Msg>();
  const [pending, start] = useTransition();
  const nums = (id: string) => cols.map((c) => v[`${c.slot}:${id}`]).filter((x) => x !== "" && x !== undefined && !/^a/i.test(x)).map(Number).filter(Number.isFinite);
  const total = (id: string) => { const n = nums(id); if (!n.length) return ""; const s = n.reduce((a, b) => a + b, 0); return summary === "sum" ? String(Math.round(s * 10) / 10) : String(Math.round(s / n.length)); };
  const save = () => start(async () => {
    for (const c of cols) {
      const r = await saveActivityMarks(offeringId, kind, c.slot, students.map((s) => ({ studentId: s.id, value: v[`${c.slot}:${s.id}`] ?? "" })));
      if (r.error) return setMsg(r);
    }
    setMsg({ ok: "Marks saved." });
  });
  const entered = students.filter((s) => cols.some((c) => (v[`${c.slot}:${s.id}`] ?? "") !== "")).length;
  return (
    <div>
      <div className="flex items-center gap-3"><p className="text-sm text-slate-600">{entered} of {students.length} students have marks. Each mark is out of {max}; type AB for absent.</p>{canEdit && <button className="btn ml-auto" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save marks"}</button>}</div>
      <Note m={msg} />
      <div className="mt-3 max-h-[28rem] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white"><tr className="border-b border-slate-200 text-left text-slate-600"><th className="px-2 py-1.5">Sl.</th><th className="px-2 py-1.5">Register number</th><th className="px-2 py-1.5">Name</th>{cols.map((c) => <th key={c.slot} className="px-2 py-1.5 text-center">{c.label}</th>)}<th className="px-2 py-1.5 text-center">{summaryLabel}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {students.map((s, i) => (
              <tr key={s.id}><td className="px-2 py-1">{i + 1}</td><td className="px-2 py-1">{s.regNo}</td><td className="px-2 py-1">{s.name}</td>
                {cols.map((c) => <td key={c.slot} className="px-2 py-1 text-center">{canEdit ? <input className="field w-16 py-1 text-center" aria-label={`${c.label} of ${s.regNo}`} value={v[`${c.slot}:${s.id}`] ?? ""} onChange={(e) => setV({ ...v, [`${c.slot}:${s.id}`]: e.target.value })} /> : v[`${c.slot}:${s.id}`] || "-"}</td>)}
                <td className="px-2 py-1 text-center font-medium">{total(s.id) || "-"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
