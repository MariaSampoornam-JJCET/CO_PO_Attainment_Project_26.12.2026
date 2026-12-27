import Link from "next/link";
import { prisma } from "@copo/db";
import { loadOffering, stepProgress } from "@/lib/offering";
import { learnerData } from "@/lib/learners";
import { CHECKLIST, type Facts } from "@/lib/checklist";
import { getActivityMarks, getEntries, getEntry } from "@/lib/coursefile";
import type { Mcq } from "@/lib/mcq";
import { Checklist } from "./Checklist";
import { Flipped, type Session } from "./Flipped";
import { Project, type ProjectData } from "./Project";
import { Cbs } from "./Cbs";
import { OpenHours } from "./OpenHours";
import type { Visit } from "@/lib/openhour";

const TABS = [["CHECK", "Checklist"], ["FLIPPED", "Flipped class"], ["PROJECT", "Project (PBL)"], ["CBS", "Content beyond syllabus"], ["OPEN", "Open hours"]] as const;

export default async function CourseFile({ params, searchParams }: { params: Promise<{ offeringId: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { offeringId } = await params;
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "CHECK";
  const { canEdit } = await loadOffering(offeringId);
  const students = await prisma.student.findMany({ where: { offeringId }, orderBy: { regNo: "asc" }, select: { id: true, regNo: true, name: true } });
  const base = `/courses/${offeringId}/`;

  let body: React.ReactNode = null;
  if (tab === "CHECK") {
    const [p, d, mentor, ticks, flipped, fm, project, pm, cbs, cm, assign, visits] = await Promise.all([
      stepProgress(offeringId), learnerData(offeringId), getEntries(offeringId, "MENTOR"), getEntry<Record<string, boolean>>(offeringId, "CHECK", "main"),
      getEntry<Session[]>(offeringId, "FLIPPED", "main"), getActivityMarks(offeringId, "FLIPPED"), getEntry<ProjectData>(offeringId, "PROJECT", "main"), getActivityMarks(offeringId, "PROJECT"),
      getEntry<{ mcqs?: Mcq[] }>(offeringId, "CBS", "main"), getActivityMarks(offeringId, "CBS"),
      prisma.assignmentMark.groupBy({ by: ["number"], where: { student: { offeringId } }, _count: true }),
      getEntries<Visit>(offeringId, "OPENHOUR"),
    ]);
    const has = (o: Record<number, unknown>) => Object.keys(o).length > 0;
    const f: Facts = {
      studentCount: students.length, cosDone: p.cosDone, seeDone: p.seeDone, surveyDone: p.surveyDone,
      exams: { IAT1: !!d.exams.IAT1, IAT2: !!d.exams.IAT2, MODEL: !!d.exams.MODEL }, mentor: { IAT1: "IAT1" in mentor, IAT2: "IAT2" in mentor, MODEL: "MODEL" in mentor },
      assignments: { 1: assign.some((a) => a.number === 1), 2: assign.some((a) => a.number === 2) },
      flipped: Array.isArray(flipped) && flipped.some((s) => s.topic), flippedMarks: has(fm), project: !!project && Object.values(project.batches ?? {}).some((b) => b.title), projectMarks: has(pm),
      cbsMcq: (cbs?.mcqs?.length ?? 0) > 0, cbsMarks: has(cm), openHours: Object.keys(visits).length > 0,
    };
    body = <Checklist offeringId={offeringId} canEdit={canEdit} ticks={ticks ?? {}}
      sections={CHECKLIST.map((s) => ({ no: s.no, title: s.title, note: s.note, items: s.items.map((i) => ({ id: i.id, label: i.label, type: i.type, href: i.href ? `${base}${i.href}` : null, auto: i.auto ? i.auto(f) : false })) }))} />;
  } else if (tab === "FLIPPED") {
    const [data, marks] = await Promise.all([getEntry<Session[]>(offeringId, "FLIPPED", "main"), getActivityMarks(offeringId, "FLIPPED")]);
    body = <Flipped offeringId={offeringId} initial={Array.isArray(data) ? data : []} students={students} marks={marks} canEdit={canEdit} units={5} />;
  } else if (tab === "PROJECT") {
    const [data, marks] = await Promise.all([getEntry<ProjectData>(offeringId, "PROJECT", "main"), getActivityMarks(offeringId, "PROJECT")]);
    body = <Project offeringId={offeringId} initial={{ batches: data?.batches ?? {}, byStudent: data?.byStudent ?? {}, reviewers: data?.reviewers ?? [] }} students={students} marks={marks} canEdit={canEdit} />;
  } else if (tab === "OPEN") {
    body = <OpenHours offeringId={offeringId} visits={await getEntries<Visit>(offeringId, "OPENHOUR")} students={students} canEdit={canEdit} />;
  } else {
    const [data, marks] = await Promise.all([getEntry<{ topic?: string; mcqs?: Mcq[] }>(offeringId, "CBS", "main"), getActivityMarks(offeringId, "CBS")]);
    body = <Cbs offeringId={offeringId} topic={data?.topic ?? ""} mcqs={data?.mcqs ?? []} students={students} marks={marks} canEdit={canEdit} />;
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Course file</h2>
        <p className="text-sm text-slate-600">The college's course file checklist (21 sections) and the records the file needs. Marks here are for the course file only and never change CO attainment. Slow learner records, circulars and assignments are in <Link className="text-indigo-700 underline" href={`${base}learners`}>Learner analysis</Link>.</p>
      </div>
      <nav aria-label="Course file tabs" className="flex flex-wrap gap-2 text-sm">
        {TABS.map(([k, l]) => <Link key={k} href={`${base}file?tab=${k}`} className={`rounded-full border px-3 py-1 ${tab === k ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white hover:bg-slate-100"}`}>{l}</Link>)}
      </nav>
      {body}
    </div>
  );
}
