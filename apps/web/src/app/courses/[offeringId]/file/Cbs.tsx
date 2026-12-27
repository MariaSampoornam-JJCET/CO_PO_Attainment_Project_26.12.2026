"use client";

import { useState, useTransition } from "react";
import { saveEntry } from "@/app/actions/coursefile";
import type { Mcq } from "@/lib/mcq";
import { MarksGrid, McqEditor, Note, type Msg } from "./Shared";

export function Cbs({ offeringId, topic: t0, mcqs: m0, students, marks, canEdit }: { offeringId: string; topic: string; mcqs: Mcq[]; students: { id: string; regNo: string; name: string }[]; marks: Parameters<typeof MarksGrid>[0]["initial"]; canEdit: boolean }) {
  const [topic, setTopic] = useState(t0);
  const [mcqs, setMcqs] = useState(m0);
  const [msg, setMsg] = useState<Msg>();
  const [pending, start] = useTransition();
  const save = () => start(async () => setMsg(await saveEntry(offeringId, "CBS", "main", { topic, mcqs })));
  const dl = (btn: string) => `/courses/${offeringId}/file/download?btn=${btn}`;
  return (
    <div className="space-y-4">
      <section className="card">
        <h3 className="text-sm font-semibold">Content beyond the syllabus</h3>
        <label className="mt-2 block text-sm font-medium">Topic <input className="field mt-1" value={topic} disabled={!canEdit} onChange={(e) => setTopic(e.target.value)} placeholder="for example JSP" /></label>
        <h4 className="mt-3 text-sm font-semibold">MCQs <span className="font-normal text-slate-500">({mcqs.length})</span></h4>
        <McqEditor value={mcqs} onChange={setMcqs} canEdit={canEdit} />
        <div className="mt-4 flex flex-wrap gap-2">{canEdit && <button className="btn" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save"}</button>}<a className="btn-light" href={dl("cbs-mcq")}>Download MCQs with answer key (Word)</a></div>
        <Note m={msg} />
      </section>
      <section className="card">
        <h3 className="text-sm font-semibold">Marks (out of 10)</h3>
        <div className="mt-2"><MarksGrid offeringId={offeringId} kind="CBS" cols={[{ slot: 1, label: "Marks" }]} students={students} initial={marks} canEdit={canEdit} summary="sum" summaryLabel="Marks" /></div>
        <div className="mt-3"><a className="btn-light" href={dl("cbs-eval")}>Download evaluation record (Word)</a></div>
      </section>
    </div>
  );
}
