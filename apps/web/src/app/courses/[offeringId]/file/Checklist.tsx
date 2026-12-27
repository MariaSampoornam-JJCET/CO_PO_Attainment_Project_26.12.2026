"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveEntry } from "@/app/actions/coursefile";
import { Note, type Msg } from "./Shared";

type Item = { id: string; label: string; type: "APP" | "HAND" | "LATER"; href: string | null; auto: boolean };
type Sec = { no: number; title: string; note?: string; items: Item[] };

const BADGE = { APP: ["bg-indigo-100 text-indigo-800", "From the app"], HAND: ["bg-amber-100 text-amber-900", "Paper / handwritten"], LATER: ["bg-slate-100 text-slate-600", "Coming later"] } as const;

export function Checklist({ offeringId, sections, ticks, canEdit }: { offeringId: string; sections: Sec[]; ticks: Record<string, boolean>; canEdit: boolean }) {
  const [t, setT] = useState(ticks);
  const [msg, setMsg] = useState<Msg>();
  const [pending, start] = useTransition();
  const done = (i: Item) => i.type === "LATER" ? !!t[i.id] : i.type === "APP" ? i.auto || !!t[i.id] : !!t[i.id];
  const all = sections.flatMap((s) => s.items);
  const n = all.filter(done).length;
  const save = () => start(async () => setMsg(await saveEntry(offeringId, "CHECK", "main", t)));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm"><strong>{n}</strong> of {all.length} items ready ({Math.round((n / all.length) * 100)}%).</p>
        <div className="h-2 w-48 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-green-500" style={{ width: `${(n / all.length) * 100}%` }} /></div>
        {canEdit && <button className="btn ml-auto" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save ticks"}</button>}
      </div>
      <p className="mt-1 text-xs text-slate-500">Items marked "From the app" tick themselves when the data exists. Tick the paper items yourself when they are in the file. The college checklist is the same for all four departments.</p>
      <Note m={msg} />
      <div className="mt-3 space-y-2">
        {sections.map((s) => {
          const c = s.items.filter(done).length;
          return (
            <details key={s.no} className="rounded-md border border-slate-200 bg-white" open={c < s.items.length && s.items.some((i) => i.type === "APP")}>
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium">{s.no}. {s.title} <span className={`ml-2 text-xs font-normal ${c === s.items.length ? "text-green-700" : "text-slate-500"}`}>{c}/{s.items.length}</span></summary>
              {s.note && <p className="px-3 text-xs text-slate-500">{s.note}</p>}
              <ul className="divide-y divide-slate-100 px-3 pb-2">
                {s.items.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-2 py-1.5 text-sm">
                    <input type="checkbox" checked={done(i)} disabled={!canEdit || (i.type === "APP" && i.auto)} aria-label={i.label} onChange={(e) => setT({ ...t, [i.id]: e.target.checked })} />
                    <span className="min-w-0 flex-1">{i.label}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${BADGE[i.type][0]}`}>{BADGE[i.type][1]}</span>
                    {i.href && <Link className="text-indigo-700 underline" href={i.href}>Open</Link>}
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </div>
  );
}
