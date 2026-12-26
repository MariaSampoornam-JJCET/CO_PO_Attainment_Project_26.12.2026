"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { checkMark, chooseOption, type Question } from "@copo/engine";
import { applyMarksUpload, parseMarksUpload, saveMarks, setAbsent, saveTotal, type MarkCell } from "@/app/actions/exam";

type Col = { key: string; subPartId: string; qLabel: string; subLabel: string; max: number; co: string; questionNumber: number; optLabel: string };
type Stu = { id: string; regNo: string; name: string };

export function MarksGrid({ offeringId, type, canEdit, columns, questions, students, initialMarks, initialAbsent }: {
  offeringId: string; type: string; canEdit: boolean; columns: Col[]; questions: Question[]; students: Stu[];
  initialMarks: Record<string, number>; initialAbsent: string[];
}) {
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(initialMarks).map(([k, v]) => [k, String(v)])));
  const [absent, setAbs] = useState<Set<string>>(new Set(initialAbsent));
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const [error, setError] = useState<string>();
  const queue = useRef<Map<string, MarkCell>>(new Map());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [filter, setFilter] = useState("");

  const kk = (sid: string, spid: string) => `${sid}:${spid}`;
  const parse = (s: string | undefined): number | null | "bad" => { if (s === undefined || s.trim() === "") return null; const n = Number(s); return Number.isFinite(n) ? n : "bad"; };
  const colBy = useMemo(() => new Map(columns.map((c) => [c.subPartId, c])), [columns]);

  const flush = async () => {
    timer.current = null;
    const cells = [...queue.current.values()];
    queue.current.clear();
    if (!cells.length) return;
    setStatus("saving");
    const r = await saveMarks(offeringId, type, cells);
    if (r.error) { setStatus("error"); setError(r.error); } else { setStatus("saved"); setError(undefined); }
  };
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); void flush(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const put = (sid: string, spid: string, raw: string) => {
    setText((t) => ({ ...t, [kk(sid, spid)]: raw }));
    const v = parse(raw);
    const col = colBy.get(spid)!;
    if (v === "bad" || (v !== null && checkMark(v, col.max))) return; // shown in red, not saved
    queue.current.set(kk(sid, spid), { studentId: sid, subPartId: spid, value: v });
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  };

  const rowInfo = (sid: string) => {
    const marks: Record<string, number | null> = {};
    let badCells = 0;
    for (const c of columns) {
      const v = parse(text[kk(sid, c.subPartId)]);
      if (v === "bad" || (v !== null && checkMark(v, c.max))) { badCells++; marks[c.subPartId] = null; } else marks[c.subPartId] = v;
    }
    let total = 0, blanks = 0, both: number[] = [], none: number[] = [], any = false;
    for (const q of questions) {
      const { option, issue } = chooseOption(q, marks);
      if (issue === "BOTH_OPTIONS") both.push(Number(q.id));
      for (const it of option.items) { const v = marks[it.id]; if (typeof v === "number") { total += v; any = true; } else blanks++; }
      if (issue === "NO_OPTION") none.push(Number(q.id));
    }
    return { total, blanks, both, none: any ? none : [], badCells, any };
  };

  const toggleAbsent = async (sid: string) => {
    const next = !absent.has(sid);
    setAbs((s) => { const n = new Set(s); next ? n.add(sid) : n.delete(sid); return n; });
    const r = await setAbsent(offeringId, type, sid, next);
    if (r.error) setError(r.error);
  };

  const paste = (e: React.ClipboardEvent<HTMLInputElement>, si: number, ci: number) => {
    const t = e.clipboardData.getData("text");
    if (!/[\t\n]/.test(t.trim())) return;
    e.preventDefault();
    const lines = t.replace(/\r/g, "").split("\n").filter((l, i, a) => l.length || i < a.length - 1);
    lines.forEach((line, r) => line.split("\t").forEach((val, c) => {
      const st = shown[si + r], col = columns[ci + c];
      if (st && col && !absent.has(st.id)) put(st.id, col.subPartId, val.trim());
    }));
  };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>, si: number, ci: number) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    document.getElementById(`c-${si + 1}-${ci}`)?.focus();
  };

  const shown = students.filter((s) => !filter || s.regNo.toLowerCase().includes(filter.toLowerCase()) || s.name.toLowerCase().includes(filter.toLowerCase()));
  const groups: { label: string; co: string; n: number }[] = [];
  for (const c of columns) { const g = groups[groups.length - 1]; if (g && g.label === c.qLabel) g.n++; else groups.push({ label: c.qLabel, co: c.co, n: 1 }); }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <input aria-label="Find a student" placeholder="Find a student" value={filter} onChange={(e) => setFilter(e.target.value)} className="field w-48" />
        <span role="status" className={status === "error" ? "text-red-700" : "text-slate-500"}>{status === "saving" ? "Saving…" : status === "error" ? "Not saved" : "Saved"}</span>
        <span className="text-xs text-slate-500">Type marks (steps of 0.5). Enter moves down. You can paste a block copied from Excel.</span>
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="card max-h-[70vh] overflow-auto p-0">
        <table className="border-separate border-spacing-0 text-center text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50">
            <tr>
              <th rowSpan={4} className="sticky left-0 z-20 bg-slate-50 px-2 py-1 text-left">Reg. no.</th>
              <th rowSpan={4} className="sticky left-24 z-20 bg-slate-50 px-2 py-1 text-left">Name</th>
              <th rowSpan={4} className="px-2">Absent</th>
              {groups.map((g, i) => <th key={i} colSpan={g.n} className="border-l border-slate-200 px-1 py-1">{g.label}</th>)}
              <th rowSpan={4} className="border-l border-slate-200 px-2">Total</th><th rowSpan={4} className="px-2">Status</th>
            </tr>
            <tr>{columns.map((c) => <th key={c.key} className="border-l border-slate-100 px-1 text-slate-500">{c.subLabel}</th>)}</tr>
            <tr>{columns.map((c) => <th key={c.key} className="border-l border-slate-100 px-1 font-normal text-slate-500">/{c.max}</th>)}</tr>
            <tr>{columns.map((c) => <th key={c.key} className="border-l border-slate-100 px-1 font-normal text-indigo-700">{c.co}</th>)}</tr>
          </thead>
          <tbody>
            {shown.map((s, si) => {
              const ab = absent.has(s.id);
              const info = rowInfo(s.id);
              return (
                <tr key={s.id} className="border-t border-slate-100 odd:bg-white even:bg-slate-50/50">
                  <td className="sticky left-0 bg-inherit px-2 py-1 text-left font-medium">{s.regNo}</td>
                  <td className="sticky left-24 max-w-40 truncate bg-inherit px-2 py-1 text-left" title={s.name}>{s.name}</td>
                  <td><input type="checkbox" aria-label={`Absent: ${s.name}`} disabled={!canEdit} checked={ab} onChange={() => toggleAbsent(s.id)} /></td>
                  {columns.map((c, ci) => {
                    const raw = text[kk(s.id, c.subPartId)] ?? "";
                    const v = parse(raw);
                    const invalid = v === "bad" || (v !== null && !!checkMark(v, c.max));
                    return (
                      <td key={c.key} className="border-l border-slate-100 p-0">
                        {ab ? <span className="text-slate-400">AB</span> : (
                          <input id={`c-${si}-${ci}`} aria-label={`${s.regNo} ${c.qLabel}.${c.subLabel}`} disabled={!canEdit} value={raw} inputMode="decimal"
                            title={invalid && v !== "bad" && v !== null ? checkMark(v, c.max) ?? "" : undefined}
                            onChange={(e) => put(s.id, c.subPartId, e.target.value)} onFocus={(e) => e.target.select()} onPaste={(e) => paste(e, si, ci)} onKeyDown={(e) => onKey(e, si, ci)}
                            className={`h-7 w-9 border-0 bg-transparent text-center outline-none focus:bg-indigo-50 ${invalid ? "bg-red-100 text-red-700" : ""}`} />
                        )}
                      </td>
                    );
                  })}
                  <td className="border-l border-slate-200 px-2 font-semibold">{ab ? "AB" : info.total}</td>
                  <td className="px-2 text-left">
                    {ab ? <span className="text-slate-400">Absent</span>
                      : info.both.length ? <span role="alert" className="text-red-700">Q{info.both.join(", Q")}: marks in both (a) and (b). Keep only the one evaluated.</span>
                      : info.badCells ? <span className="text-red-700">{info.badCells} invalid cell{info.badCells === 1 ? "" : "s"}</span>
                      : info.none.length ? <span className="text-amber-700">No option chosen in Q{info.none.join(", Q")}</span>
                      : info.any && info.blanks ? <span className="text-amber-700">{info.blanks} blank</span>
                      : info.any ? <span className="text-green-700">ok</span> : <span className="text-slate-400">no marks</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TotalOnlyGrid({ offeringId, type, canEdit, students, totals, initialAbsent }: { offeringId: string; type: string; canEdit: boolean; students: Stu[]; totals: Record<string, number>; initialAbsent: string[] }) {
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, String(v)])));
  const [absent, setAbs] = useState(new Set(initialAbsent));
  const [msg, setMsg] = useState<string>();
  return (
    <div className="space-y-2">
      <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Total-only exams are used for the learner analysis but not for CO attainment.</p>
      {msg && <p role="alert" className="text-sm text-red-700">{msg}</p>}
      <div className="card max-h-[70vh] overflow-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600"><tr><th className="px-3 py-2">Reg. no.</th><th>Name</th><th>Absent</th><th>Total (out of 100)</th></tr></thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="px-3 py-1">{s.regNo}</td><td>{s.name}</td>
                <td><input type="checkbox" aria-label={`Absent: ${s.name}`} disabled={!canEdit} checked={absent.has(s.id)} onChange={async () => { const n = !absent.has(s.id); setAbs((a) => { const x = new Set(a); n ? x.add(s.id) : x.delete(s.id); return x; }); const r = await setAbsent(offeringId, type, s.id, n); setMsg(r.error); }} /></td>
                <td><input aria-label={`Total of ${s.regNo}`} disabled={!canEdit || absent.has(s.id)} value={absent.has(s.id) ? "AB" : vals[s.id] ?? ""} className="field w-24"
                  onChange={(e) => setVals((v) => ({ ...v, [s.id]: e.target.value }))}
                  onBlur={async (e) => { const t = e.target.value.trim(); const r = await saveTotal(offeringId, type, s.id, t === "" ? null : Number(t)); setMsg(r.error); }} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MarksUpload({ offeringId, type }: { offeringId: string; type: string }) {
  const router = useRouter();
  const [state, action, busy] = useActionState(parseMarksUpload.bind(null, offeringId, type), undefined);
  const [done, setDone] = useState<string>();
  const [err, setErr] = useState<string>();
  const apply = async () => {
    if (!state?.rows) return;
    const r = await applyMarksUpload(offeringId, type, state.rows.map(({ regNo, absent, cells }) => ({ regNo, absent, cells })));
    if (r.error) { setErr(r.error); return; }
    setErr(undefined); setDone(r.ok); router.refresh();
  };
  return (
    <details className="card">
      <summary className="cursor-pointer text-sm font-semibold">Upload marks from an Excel sheet</summary>
      <form action={action} className="mt-3 flex flex-wrap items-end gap-3" onSubmit={() => setDone(undefined)}>
        <input name="file" type="file" accept=".xlsx,.csv" className="field max-w-xs" />
        <button className="btn-light" disabled={busy}>{busy ? "Reading…" : "Check the sheet"}</button>
        <a href={`/courses/${offeringId}/internal/template?exam=${type}`} className="text-sm text-indigo-700 hover:underline">Download the marks template</a>
      </form>
      {state?.error && <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.rows && (
        <div className="mt-3 text-sm">
          <p><strong>{state.rows.length}</strong> student{state.rows.length === 1 ? "" : "s"} ready to load{(state.errors?.length ?? 0) > 0 ? `, ${state.errors!.length} problem${state.errors!.length === 1 ? "" : "s"} found` : ""}.</p>
          {(state.errors?.length ?? 0) > 0 && <ul className="mt-1 max-h-40 list-disc overflow-auto pl-5 text-red-700">{state.errors!.map((e, i) => <li key={i}>Row {e.row}, {e.message}</li>)}</ul>}
          {state.rows.length > 0 && <button className="btn mt-2" onClick={apply}>Load these {state.rows.length} students</button>}
          <p className="mt-1 text-xs text-slate-500">Nothing is saved until you press the button. Rows with problems are skipped.</p>
        </div>
      )}
      {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
      {done && <p role="status" className="mt-2 text-sm text-green-700">{done}</p>}
    </details>
  );
}
