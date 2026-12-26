"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { suggestMappingByRules } from "@copo/engine";
import { parseCoUpload, saveCos, suggestCoMapping, type CoInput, type CoSaveState } from "@/app/actions/cos";

type Col = { code: string; title: string };
type Row = CoInput & { key: string };

const K_NAMES: Record<string, string> = { K1: "Remember", K2: "Understand", K3: "Apply", K4: "Analyze", K5: "Evaluate", K6: "Create" };
const K_LEVELS = Object.keys(K_NAMES);

const toRows = (initial: CoInput[]): Row[] => (initial.length ? initial : [{ code: "CO1", text: "", kLevel: "", map: {} }]).map((c, i) => ({ ...c, key: c.id ?? `new${i}` }));

export function CoMatrix({ offeringId, canEdit, columns, initial, aiEnabled = false }: { offeringId: string; canEdit: boolean; columns: Col[]; initial: CoInput[]; aiEnabled?: boolean }) {
  const router = useRouter();
  const sig = JSON.stringify(initial);
  const [rows, setRows] = useState<Row[]>(() => toRows(initial));
  useEffect(() => setRows(toRows(initial)), [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  const [saved, setSaved] = useState<CoSaveState>();
  const [pending, start] = useTransition();
  const [suggesting, startSuggest] = useTransition();
  const [suggestError, setSuggestError] = useState<string>();
  const [reasons, setReasons] = useState<{ co: string; po: string; level: number; reason: string }[]>();
  const [upload, uploadAction, uploading] = useActionState(parseCoUpload.bind(null, offeringId), undefined);

  const set = (key: string, patch: Partial<CoInput>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const setCell = (key: string, po: string, raw: string) => {
    const v = raw.trim().slice(-1);
    const level = v === "1" || v === "2" || v === "3" ? Number(v) : v === "" || v === "-" ? null : undefined;
    if (level === undefined) return; // ignore anything else
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, map: { ...r.map, [po]: level } } : r)));
  };
  const addRow = () => setRows((rs) => {
    const next = Math.max(0, ...rs.map((r) => Number(r.code.replace(/\D/g, "")) || 0)) + 1;
    return [...rs, { key: `new${Date.now()}`, code: `CO${next}`, text: "", kLevel: "", map: {} }];
  });
  const average = (po: string) => {
    const v = rows.map((r) => r.map[po]).filter((x): x is number => typeof x === "number");
    return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : "-";
  };
  const unmapped = rows.filter((r) => !Object.values(r.map).some((x) => typeof x === "number")).map((r) => r.code);

  const anyMapped = rows.some((r) => Object.values(r.map).some((x) => typeof x === "number"));
  const showDraft = (mappings: { co: string; po: string; level: number; reason: string }[]) => {
    const byCo = new Map<string, Record<string, number | null>>();
    for (const m of mappings) byCo.set(m.co, { ...(byCo.get(m.co) ?? {}), [m.po]: m.level });
    setRows((rs) => rs.map((r) => ({ ...r, map: byCo.get(r.code.trim().toUpperCase()) ?? {} })));
    setReasons(mappings);
    setSaved(undefined);
  };
  const confirmOverwrite = () => !anyMapped || window.confirm("The draft will replace the mapping now in the table (nothing is saved until you press Save). Continue?");
  const suggest = () => {
    if (rows.some((r) => !r.text.trim())) { setSuggestError("Type the text of every CO first."); return; }
    if (!confirmOverwrite()) return;
    setSuggestError(undefined);
    showDraft(suggestMappingByRules(rows.map((r) => ({ code: r.code.trim().toUpperCase(), text: r.text, kLevel: r.kLevel })), columns.map((c) => c.code)));
  };
  const suggestAi = () => {
    if (!confirmOverwrite()) return;
    setSuggestError(undefined);
    startSuggest(async () => {
      const res = await suggestCoMapping(offeringId, rows.map((r) => ({ code: r.code, text: r.text, kLevel: r.kLevel })));
      if (res.error || !res.mappings) { setSuggestError(res.error ?? "No suggestion was returned."); return; }
      showDraft(res.mappings);
    });
  };

  const applyUpload = () => {
    if (!upload?.cos) return;
    setRows(upload.cos.map((c, i) => ({ key: `up${i}`, id: rows.find((r) => r.code === c.code)?.id, code: c.code, text: c.text, kLevel: c.kLevel, map: c.map })));
    setSaved(undefined);
  };
  const save = () => start(async () => {
    const res = await saveCos(offeringId, rows.map(({ key: _k, ...r }) => r));
    setSaved(res);
    if (res?.ok) router.refresh();
  });

  return (
    <div className="space-y-4">
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr><th className="px-3 py-2">CO</th><th className="px-3 py-2">Course outcome</th><th className="px-3 py-2">K-level</th><th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-slate-100 align-top last:border-0">
                <td className="px-3 py-2"><input aria-label="CO code" value={r.code} disabled={!canEdit} onChange={(e) => set(r.key, { code: e.target.value.toUpperCase() })} className="field w-20 min-w-[4.5rem] shrink-0" /></td>
                <td className="px-3 py-2"><textarea aria-label={`Text of ${r.code}`} value={r.text} disabled={!canEdit} rows={2} onChange={(e) => set(r.key, { text: e.target.value })} className="field min-w-80" /></td>
                <td className="px-3 py-2">
                  <select aria-label={`K-level of ${r.code}`} value={r.kLevel} disabled={!canEdit} onChange={(e) => set(r.key, { kLevel: e.target.value })} className="field w-40">
                    <option value="">Select</option>
                    {[...K_LEVELS, ...(r.kLevel && !K_LEVELS.includes(r.kLevel) ? [r.kLevel] : [])].map((k) => <option key={k} value={k}>{K_NAMES[k] ? `${k} - ${K_NAMES[k]}` : k}</option>)}
                  </select>
                  {r.kLevel && K_NAMES[r.kLevel] && <span className="mt-1 block text-xs text-slate-500">{K_NAMES[r.kLevel]}</span>}
                </td>
                <td className="px-3 py-2">{canEdit && rows.length > 1 && <button className="text-sm text-red-700 hover:underline" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>Remove</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {canEdit && <div className="border-t border-slate-100 p-3"><button className="btn-light" onClick={addRow}>Add a CO</button></div>}
        <p className="border-t border-slate-100 px-3 py-2 text-xs text-slate-500">K-levels (Bloom's taxonomy): {K_LEVELS.map((k) => `${k} ${K_NAMES[k]}`).join(" · ")}</p>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-center text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr><th className="px-3 py-2 text-left">CO</th>{columns.map((c) => <th key={c.code} title={c.title} className="px-1 py-2 font-medium">{c.code}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-slate-100">
                <td className="px-3 py-1.5 text-left font-medium">{r.code}</td>
                {columns.map((c) => (
                  <td key={c.code} className="px-1 py-1">
                    <input aria-label={`${r.code} ${c.code}`} inputMode="numeric" maxLength={2} disabled={!canEdit} placeholder="-"
                      value={r.map[c.code] ?? ""} onChange={(e) => setCell(r.key, c.code, e.target.value)} onFocus={(e) => e.target.select()}
                      className={`h-8 w-9 rounded border text-center ${r.map[c.code] ? "border-indigo-300 bg-indigo-50 font-semibold" : "border-slate-200"}`} />
                  </td>
                ))}
              </tr>
            ))}
            <tr className="bg-slate-50 font-medium"><td className="px-3 py-2 text-left">Average</td>{columns.map((c) => <td key={c.code} className="px-1 py-2">{average(c.code)}</td>)}</tr>
          </tbody>
        </table>
      </div>

      {canEdit && (
        <div className="card space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-light" disabled={suggesting || pending} onClick={suggest}>Suggest mapping from my COs</button>
            {aiEnabled && <button className="btn-light" disabled={suggesting || pending} onClick={suggestAi}>{suggesting ? "Asking the AI…" : "Improve with AI"}</button>}
            <span className="text-sm text-slate-600">Fills the grid above from your CO words and K-levels. It is only a draft: check every cell, change what you disagree with, then press Save.</span>
          </div>
          {suggestError && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{suggestError}</p>}
          {reasons && reasons.length === 0 && <p role="status" className="text-sm text-slate-600">No clear link was found for these COs. Fill the grid by hand.</p>}
          {reasons && reasons.length > 0 && (
            <details open className="text-sm">
              <summary className="cursor-pointer font-semibold">Why these were suggested ({reasons.length}) - draft, not saved yet</summary>
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-slate-700">
                {reasons.map((m, i) => <li key={i}><strong>{m.co} → {m.po} ({m.level})</strong>: {m.reason}</li>)}
              </ul>
            </details>
          )}
        </div>
      )}

      {unmapped.length > 0 && <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{unmapped.join(", ")} {unmapped.length === 1 ? "has" : "have"} no mapped PO or PSO. That is allowed, but the CO then has no target.</p>}

      {canEdit && (
        <>
          <div className="flex items-center gap-3">
            <button className="btn" disabled={pending} onClick={save}>{pending ? "Saving…" : "Save COs and matrix"}</button>
            {saved?.ok && <span role="status" className="text-sm text-green-700">{saved.ok}</span>}
          </div>
          {saved?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{saved.error}</p>}

          <details className="card">
            <summary className="cursor-pointer text-sm font-semibold">Fill the table from an Excel sheet instead</summary>
            <form action={uploadAction} className="mt-3 flex flex-wrap items-end gap-3">
              <input name="file" type="file" accept=".xlsx,.csv" className="field max-w-xs" />
              <button className="btn-light" disabled={uploading}>{uploading ? "Reading…" : "Read the sheet"}</button>
              <a href={`/courses/${offeringId}/cos/template`} className="text-sm text-indigo-700 hover:underline">Download the template</a>
            </form>
            {upload?.error && <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{upload.error}</p>}
            {upload?.cos && (
              <div className="mt-3 text-sm">
                <p><strong>{upload.cos.length}</strong> CO{upload.cos.length === 1 ? "" : "s"} found.</p>
                {(upload.unknownColumns?.length ?? 0) > 0 && <p className="text-amber-800">Columns not used (not a PO/PSO of this course): {upload.unknownColumns!.join(", ")}.</p>}
                {(upload.errors?.length ?? 0) > 0 && <ul className="list-disc pl-5 text-red-700">{upload.errors!.map((e, i) => <li key={i}>Row {e.row}: {e.message}</li>)}</ul>}
                {upload.cos.length > 0 && <button className="btn mt-2" onClick={applyUpload}>Put these into the table above</button>}
                <p className="mt-1 text-xs text-slate-500">Nothing is saved until you press "Save COs and matrix".</p>
              </div>
            )}
          </details>
        </>
      )}
    </div>
  );
}
