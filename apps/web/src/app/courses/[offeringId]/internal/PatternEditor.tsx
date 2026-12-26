"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { validatePattern, type Pattern } from "@copo/engine";
import { copyPattern, parsePaperUpload, savePattern } from "@/app/actions/exam";

type Other = { type: string; label: string };
const KL = ["", "K1", "K2", "K3", "K4", "K5", "K6"];

export function PatternEditor({ offeringId, type, canEdit, initial, coCodes, others }: { offeringId: string; type: string; canEdit: boolean; initial: Pattern; coCodes: string[]; others: Other[] }) {
  const router = useRouter();
  const [p, setP] = useState<Pattern>(initial);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>();
  const [pending, start] = useTransition();
  const [from, setFrom] = useState(others[0]?.type ?? "");
  const [paper, paperAction, reading] = useActionState(parsePaperUpload.bind(null, offeringId, type), undefined);
  const [paperNotes, setPaperNotes] = useState<string[]>();
  const problems = useMemo(() => validatePattern(p, coCodes), [p, coCodes]);
  const byQ = (n: number) => problems.filter((x) => x.question === n);

  const setOpt = (qi: number, oi: number, patch: Partial<Pattern[number]["options"][number]>) =>
    setP((cur) => cur.map((q, i) => (i !== qi ? q : { ...q, options: q.options.map((o, j) => (j !== oi ? o : { ...o, ...patch })) })));
  const setParts = (qi: number, oi: number, fn: (s: { label: string; max: number }[]) => { label: string; max: number }[]) =>
    setOpt(qi, oi, { subParts: fn(p[qi].options[oi].subParts) });

  const save = () => start(async () => {
    const r = await savePattern(offeringId, type, p);
    setMsg(r.error ? { error: r.error } : { ok: r.ok });
    if (!r.error) router.refresh();
  });
  const copy = () => start(async () => {
    const r = await copyPattern(offeringId, type, from);
    setMsg(r.error ? { error: r.error } : { ok: r.ok });
    if (!r.error) router.refresh();
  });

  // Puts the questions read from the paper into the table below. Nothing is saved until "Save pattern".
  const usePaper = () => {
    if (!paper?.questions) return;
    const notes: string[] = [...(paper.warnings ?? [])];
    const next = p.map((q) => ({ ...q, options: q.options.map((o) => ({ ...o })) }));
    for (const pq of paper.questions) {
      const q = next.find((x) => x.number === pq.number);
      const o = q?.options.find((x) => x.label === pq.label);
      const name = pq.label === "-" ? `Q${pq.number}` : `Q${pq.number}(${pq.label})`;
      if (!q || !o) { notes.push(`${name}: not part of this pattern.`); continue; }
      if (pq.marks !== null && pq.marks !== q.max) notes.push(`${name}: the paper says ${pq.marks} marks, the pattern has ${q.max}.`);
      if (pq.cos.length === 1 && coCodes.includes(pq.cos[0])) o.co = pq.cos[0];
      else if (pq.cos.length > 1) notes.push(`${name}: the paper lists ${pq.cos.join(" and ")}. One option can have only one CO, so choose it below (or change the paper).`);
      else if (pq.cos.length === 1) notes.push(`${name}: ${pq.cos[0]} is not a CO of this course (add it in Step 2).`);
      else notes.push(`${name}: no CO found in the paper.`);
      o.unit = pq.unit; o.area = pq.area; o.kl = pq.kl; o.complexity = pq.complexity;
    }
    setP(next);
    setPaperNotes(notes);
    setMsg(undefined);
  };

  const sections: { title: string; test: (part: string) => boolean }[] = [
    { title: "Part A (10 × 1 mark)", test: (x) => x === "A1" },
    { title: "Part A (10 × 3 marks)", test: (x) => x === "A3" },
    { title: "Part B (5 × 12 marks, either/or)", test: (x) => x === "B" },
  ];
  const total = p.reduce((a, q) => a + q.max, 0);

  return (
    <div className="space-y-4">
      {canEdit && others.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="copyfrom">Copy the pattern from</label>
          <select id="copyfrom" className="field w-32" value={from} onChange={(e) => setFrom(e.target.value)}>{others.map((o) => <option key={o.type} value={o.type}>{o.label}</option>)}</select>
          <button className="btn-light" disabled={pending} onClick={() => confirm("This replaces COs and parts in this exam's pattern. Continue?") && copy()}>Copy</button>
        </div>
      )}

      {canEdit && (
        <details className="card" open={!!paper}>
          <summary className="cursor-pointer text-sm font-semibold">Fill the pattern from the question paper (.docx)</summary>
          <p className="mt-2 text-sm text-slate-600">Upload the Word file of the question paper. The app reads its table (Q. No, Unit, Area, CO Mapping, BT Level, Complexity, Marks) and fills the CO, unit, area, KL and complexity below. You check it and press Save.</p>
          <form action={paperAction} className="mt-2 flex flex-wrap items-end gap-3">
            <input name="file" type="file" accept=".docx" className="field max-w-xs" />
            <button className="btn-light" disabled={reading}>{reading ? "Reading…" : "Read the paper"}</button>
          </form>
          {paper?.error && <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{paper.error}</p>}
          {paper?.questions && (
            <div className="mt-2 text-sm">
              <p><strong>{paper.questions.length}</strong> question{paper.questions.length === 1 ? "" : "s"} found in the paper.</p>
              {(paper.warnings?.length ?? 0) > 0 && <ul className="list-disc pl-5 text-amber-800">{paper.warnings!.map((w, i) => <li key={i}>{w}</li>)}</ul>}
              {paper.questions.length > 0 && <button className="btn mt-2" onClick={usePaper}>Put these into the pattern below</button>}
            </div>
          )}
          {paperNotes && (
            <div role="status" className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-sm">
              <p className="font-medium">Filled in. Not saved yet.</p>
              {paperNotes.length > 0 && <ul className="mt-1 list-disc pl-5 text-amber-800">{paperNotes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
            </div>
          )}
        </details>
      )}

      {sections.map((sec) => {
        const qs = p.map((q, qi) => ({ q, qi })).filter(({ q }) => sec.test(q.part));
        return (
          <div key={sec.title} className="card overflow-x-auto p-0">
            <h3 className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold">{sec.title}</h3>
            <table className="w-full text-left text-sm">
              <thead className="text-slate-500"><tr><th className="px-3 py-1.5">Q</th><th className="px-2">CO</th><th className="px-2">Unit</th><th className="px-2">Area</th><th className="px-2">KL</th><th className="px-2">Complexity</th>{sec.title.startsWith("Part B") && <th className="px-2">Parts (marks)</th>}</tr></thead>
              <tbody>
                {qs.flatMap(({ q, qi }) => q.options.map((o, oi) => {
                  const name = o.label === "-" ? `${q.number}` : `${q.number}(${o.label})`;
                  const sum = o.subParts.reduce((a, s) => a + s.max, 0);
                  const bad = byQ(q.number).some((x) => x.option === o.label);
                  return (
                    <tr key={`${q.number}${o.label}`} className={`border-t border-slate-100 align-top ${bad ? "bg-red-50/40" : ""}`}>
                      <td className="px-3 py-1.5 font-medium">{name}<span className="ml-1 text-xs text-slate-400">/{q.max}</span></td>
                      <td className="px-2 py-1">
                        <select aria-label={`CO of Q${name}`} disabled={!canEdit} value={o.co ?? ""} onChange={(e) => setOpt(qi, oi, { co: e.target.value || null })} className="field w-24"><option value="">Select</option>{coCodes.map((c) => <option key={c}>{c}</option>)}</select>
                      </td>
                      <td className="px-2 py-1"><input aria-label={`Unit of Q${name}`} disabled={!canEdit} value={o.unit} onChange={(e) => setOpt(qi, oi, { unit: e.target.value })} className="field w-16" /></td>
                      <td className="px-2 py-1"><input aria-label={`Area of Q${name}`} disabled={!canEdit} value={o.area} onChange={(e) => setOpt(qi, oi, { area: e.target.value })} className="field w-28" /></td>
                      <td className="px-2 py-1"><select aria-label={`KL of Q${name}`} disabled={!canEdit} value={o.kl} onChange={(e) => setOpt(qi, oi, { kl: e.target.value })} className="field w-20">{KL.map((k) => <option key={k} value={k}>{k || "-"}</option>)}</select></td>
                      <td className="px-2 py-1"><input aria-label={`Complexity of Q${name}`} disabled={!canEdit} value={o.complexity} onChange={(e) => setOpt(qi, oi, { complexity: e.target.value })} className="field w-24" /></td>
                      {q.part === "B" && (
                        <td className="px-2 py-1">
                          <div className="flex flex-wrap items-center gap-1">
                            {o.subParts.map((s, si) => (
                              <span key={s.label} className="inline-flex items-center gap-0.5">
                                <input aria-label={`Marks of part ${s.label} of Q${name}`} type="number" step="0.5" min="0" disabled={!canEdit} value={s.max}
                                  onChange={(e) => setParts(qi, oi, (a) => a.map((x, k) => (k === si ? { ...x, max: Number(e.target.value) } : x)))} className="field w-16" />
                                {canEdit && o.subParts.length > 1 && <button type="button" aria-label={`Remove part ${s.label}`} className="text-xs text-red-700" onClick={() => setParts(qi, oi, (a) => a.filter((_, k) => k !== si).map((x, k) => ({ ...x, label: String(k + 1) })))}>×</button>}
                              </span>
                            ))}
                            {canEdit && <button type="button" className="btn-light px-2 py-1 text-xs" onClick={() => setParts(qi, oi, (a) => [...a, { label: String(a.length + 1), max: 0 }])}>Add part</button>}
                            <span className={`ml-1 text-xs ${sum === q.max ? "text-green-700" : "text-red-700"}`}>total {sum} / {q.max}</span>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        );
      })}

      <div className={`rounded-md px-3 py-2 text-sm ${problems.length ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"}`} role="status">
        {problems.length === 0 ? `The pattern is complete: ${total} marks.` : (
          <>
            <p className="font-medium">{problems.length} thing{problems.length === 1 ? "" : "s"} to fix before marks can be entered (paper total {total}).</p>
            <ul className="mt-1 list-disc pl-5">{problems.slice(0, 8).map((x, i) => <li key={i}>{x.message}</li>)}{problems.length > 8 && <li>… and {problems.length - 8} more.</li>}</ul>
          </>
        )}
      </div>

      {canEdit && (
        <div className="flex items-center gap-3">
          <button className="btn" disabled={pending} onClick={save}>{pending ? "Saving…" : "Save pattern"}</button>
          {msg?.ok && <span role="status" className="text-sm text-green-700">{msg.ok}</span>}
          {msg?.error && <span role="alert" className="text-sm text-red-700">{msg.error}</span>}
        </div>
      )}
    </div>
  );
}
