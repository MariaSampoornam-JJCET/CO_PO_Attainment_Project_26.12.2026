"use client";

import { useState, useTransition } from "react";
import { saveManualCounts, saveSurveyQuestions, setSurveyCode, setSurveyLink } from "@/app/actions/survey";

type Co = { id: string; code: string; text: string };
type Row = { id: string; coId: string; slot: number; text: string; source: "ONLINE" | "MANUAL"; counts: { n5: number; n4: number; n3: number; n2: number; n1: number }; pct: number | null };
type Msg = { error?: string; ok?: string } | undefined;

const lower = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s).replace(/\.$/, "");
const suggest = (co: Co, slot: 1 | 2) => slot === 1 ? `I am able to ${lower(co.text)}.` : `The teaching and activities helped me achieve this outcome: ${lower(co.text)}.`;
const toLocal = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const Note = ({ m }: { m: Msg }) => m?.error ? <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{m.error}</p> : m?.ok ? <p role="status" className="mt-2 text-sm text-green-700">{m.ok}</p> : null;

export function SurveyPanel(p: {
  offeringId: string; canEdit: boolean; cos: Co[]; entries: { coId: string; slot: number; text: string }[]; mode: "ONLINE" | "MANUAL";
  link: { status: "DRAFT" | "OPEN" | "CLOSED"; closesAt: string | null; accessCode: string } | null; url: string | null; qr: string | null; rows: Row[];
  responded: number; total: number; missing: string[];
}) {
  const key = (coId: string, slot: number) => `${coId}:${slot}`;
  const [text, setText] = useState<Record<string, string>>(Object.fromEntries(p.entries.map((e) => [key(e.coId, e.slot), e.text])));
  const [mode, setMode] = useState(p.mode);
  const [closes, setCloses] = useState(toLocal(p.link?.closesAt ?? null));
  const [qm, setQm] = useState<Msg>(); const [lm, setLm] = useState<Msg>(); const [cm, setCm] = useState<Msg>();
  const [counts, setCounts] = useState<Record<string, number[]>>(Object.fromEntries(p.rows.map((r) => [r.id, [r.counts.n5, r.counts.n4, r.counts.n3, r.counts.n2, r.counts.n1]])));
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState(p.link?.accessCode ?? ""); const [codeMsg, setCodeMsg] = useState<Msg>();

  const saveQ = () => start(async () => setQm(await saveSurveyQuestions(p.offeringId, mode, p.cos.flatMap((c) => ([1, 2] as const).map((slot) => ({ coId: c.id, slot, text: text[key(c.id, slot)] ?? "" }))))));
  const fill = () => { const n = { ...text }; for (const c of p.cos) for (const s of [1, 2] as const) if (!n[key(c.id, s)]?.trim()) n[key(c.id, s)] = suggest(c, s); setText(n); setQm({ ok: "Suggested questions filled in. Edit them if you like, then press Save questions." }); };
  const link = (status: "DRAFT" | "OPEN" | "CLOSED") => start(async () => setLm(await setSurveyLink(p.offeringId, status, closes ? new Date(closes).toISOString() : null)));
  const saveC = () => start(async () => setCm(await saveManualCounts(p.offeringId, p.rows.filter((r) => r.source === "MANUAL").map((r) => { const c = counts[r.id] ?? [0, 0, 0, 0, 0]; return { entryId: r.id, n5: c[0], n4: c[1], n3: c[2], n2: c[3], n1: c[4] }; }))));
  const copy = async () => { if (p.url) { await navigator.clipboard.writeText(p.url); setCopied(true); setTimeout(() => setCopied(false), 2000); } };
  const status = p.link?.status ?? "DRAFT";

  return (
    <div className="space-y-4">
      <section className="card">
        <h2 className="text-base font-semibold">a) Survey questions</h2>
        <p className="mt-1 text-sm text-slate-600">Two questions for every CO. Students rate each from Very high to Low.</p>
        <fieldset className="mt-3 flex flex-wrap gap-4 text-sm" disabled={!p.canEdit}>
          <legend className="sr-only">How the answers are collected</legend>
          <label className="flex items-center gap-2"><input type="radio" checked={mode === "ONLINE"} onChange={() => setMode("ONLINE")} /> Students answer through a public link</label>
          <label className="flex items-center gap-2"><input type="radio" checked={mode === "MANUAL"} onChange={() => setMode("MANUAL")} /> I type the counts (for example from a Google Form)</label>
        </fieldset>
        <div className="mt-3 space-y-4">
          {p.cos.map((c) => (
            <div key={c.id}>
              <p className="text-sm font-medium">{c.code} <span className="font-normal text-slate-500">{c.text}</span></p>
              {([1, 2] as const).map((s) => (
                <input key={s} className="field mt-1" disabled={!p.canEdit} placeholder={`Question ${s} for ${c.code}`} aria-label={`${c.code} question ${s}`} maxLength={300}
                  value={text[key(c.id, s)] ?? ""} onChange={(e) => setText({ ...text, [key(c.id, s)]: e.target.value })} />
              ))}
            </div>
          ))}
        </div>
        {p.canEdit && <div className="mt-3 flex flex-wrap gap-2"><button className="btn-light" onClick={fill}>Suggest questions</button><button className="btn" onClick={saveQ} disabled={pending}>Save questions</button></div>}
        <Note m={qm} />
      </section>

      {mode === "ONLINE" && (
        <section className="card">
          <h2 className="text-base font-semibold">b) Public survey link</h2>
          <p className="mt-1 text-sm text-slate-600">Share this link with the class after the Model exam. Students enter their register number and answer. Each student can answer once, and you never see who gave which answer, only who has not answered.</p>
          <label className="mt-3 block text-sm font-medium">Closes automatically on
            <input type="datetime-local" className="field mt-1 max-w-xs" value={closes} onChange={(e) => setCloses(e.target.value)} disabled={!p.canEdit} />
          </label>
          <p className="mt-2 text-sm">Status: <strong>{status === "OPEN" ? "Open" : status === "CLOSED" ? "Closed" : "Not opened yet"}</strong>{p.link?.closesAt && status === "OPEN" && new Date(p.link.closesAt) < new Date() ? " (closing time has passed)" : ""}</p>
          {p.canEdit && (
            <div className="mt-2 flex flex-wrap gap-2">
              {status !== "OPEN" && <button className="btn" onClick={() => link("OPEN")} disabled={pending}>{p.link ? "Open the survey" : "Create link and open"}</button>}
              {status === "OPEN" && <button className="btn-light" onClick={() => link("CLOSED")} disabled={pending}>Close now</button>}
              {status === "OPEN" && <button className="btn-light" onClick={() => link("OPEN")} disabled={pending}>Update closing time</button>}
            </div>
          )}
          <Note m={lm} />
          {p.link && (
            <div className="mt-3 text-sm">
              <label className="font-medium">Class code (optional extra check)
                <input className="field mt-1 max-w-xs" value={code} maxLength={30} onChange={(e) => setCode(e.target.value)} disabled={!p.canEdit} placeholder="for example IT-A-2026" />
              </label>
              <p className="mt-1 text-slate-600">If you set a code, a student must type it with the register number. Tell it to the class in person; it stops people who only have the link. Leave it empty for no code.</p>
              {p.canEdit && <button className="btn-light mt-2" disabled={pending} onClick={() => start(async () => setCodeMsg(await setSurveyCode(p.offeringId, code)))}>Save class code</button>}
              <Note m={codeMsg} />
            </div>
          )}
          {p.url && (
            <div className="mt-3 flex flex-wrap items-start gap-4">
              {p.qr && <img src={p.qr} alt="QR code of the survey link" width={144} height={144} />}
              <div className="min-w-0 flex-1 text-sm">
                <input readOnly className="field" value={p.url} aria-label="Survey link" onFocus={(e) => e.currentTarget.select()} />
                <button className="btn-light mt-2" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
                <p className="mt-2 text-slate-600">{p.responded} of {p.total} students have answered.</p>
                {p.missing.length > 0 && p.responded > 0 && (
                  <details className="mt-1"><summary className="cursor-pointer text-indigo-700">Who has not answered ({p.missing.length})</summary><ul className="mt-1 max-h-40 list-disc overflow-auto pl-5">{p.missing.map((m) => <li key={m}>{m}</li>)}</ul></details>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="card">
        <h2 className="text-base font-semibold">{mode === "ONLINE" ? "c) Results" : "b) Counts"}</h2>
        {p.rows.length === 0 ? <p className="mt-2 text-sm text-slate-600">Save the questions first.</p> : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-slate-600"><th className="px-2 py-1.5">CO</th><th className="px-2 py-1.5">Question</th><th className="px-2 py-1.5 text-center">Very high</th><th className="px-2 py-1.5 text-center">High</th><th className="px-2 py-1.5 text-center">Average</th><th className="px-2 py-1.5 text-center">Below avg</th><th className="px-2 py-1.5 text-center">Low</th><th className="px-2 py-1.5 text-center">%</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {p.rows.map((r) => {
                  const co = p.cos.find((c) => c.id === r.coId)?.code;
                  const typed = r.source === "MANUAL";
                  const c = counts[r.id] ?? [0, 0, 0, 0, 0];
                  return (
                    <tr key={r.id}>
                      <td className="px-2 py-1.5 font-medium">{co}</td><td className="px-2 py-1.5">{r.text}</td>
                      {[0, 1, 2, 3, 4].map((i) => (
                        <td key={i} className="px-2 py-1.5 text-center">
                          {typed && p.canEdit ? <input type="number" min={0} className="field w-16 py-1 text-center" aria-label={`${co} question ${r.slot} count ${i + 1}`} value={c[i]} onChange={(e) => setCounts({ ...counts, [r.id]: c.map((x, j) => (j === i ? Number(e.target.value) : x)) })} />
                            : [r.counts.n5, r.counts.n4, r.counts.n3, r.counts.n2, r.counts.n1][i]}
                        </td>
                      ))}
                      <td className="px-2 py-1.5 text-center">{r.pct === null ? "No data" : r.pct.toFixed(1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {mode === "MANUAL" && p.canEdit && p.rows.some((r) => r.source === "MANUAL") && <button className="btn mt-3" onClick={saveC} disabled={pending}>Save counts</button>}
        {mode === "MANUAL" && p.rows.some((r) => r.source === "ONLINE") && <p className="mt-2 text-sm text-amber-800">Press Save questions above to switch these to typed counts.</p>}
        <Note m={cm} />
      </section>
    </div>
  );
}
