import Link from "next/link";
import { loadOffering } from "@/lib/offering";
import { assignmentAudience, EXAM_LABEL, EXAM_TYPES, learnerData, meetingList } from "@/lib/learners";
import { MARK_BUCKETS } from "@copo/engine";
import { ExamTable } from "./ExamTable";
import { PrintButton } from "./PrintButton";
import { MeetingCard } from "./MeetingCard";
import { AssignmentGrid } from "./AssignmentGrid";
import { prisma } from "@copo/db";
import { ActionPlan } from "./ActionPlan";
import { ACTIONS, GUIDANCE, PROBLEMS, getEntries, suggestMentoring, type MentorRow } from "@/lib/coursefile";

const pct = (n: number | null) => (n === null ? "-" : `${n.toFixed(1)}%`);
const TABS = [...EXAM_TYPES.map((t) => ({ key: t, label: EXAM_LABEL[t] })), { key: "UNI", label: "University" }, { key: "SUMMARY", label: "Summary" }, { key: "OVERALL", label: "Overall" }, { key: "ASSIGN", label: "Assignments" }, { key: "ACTION", label: "Action plan" }];

function Bars({ title, groups, series }: { title: string; groups: string[]; series: { name: string; color: string; values: number[] }[] }) {
  const top = Math.max(1, ...series.flatMap((s) => s.values));
  return (
    <figure className="mt-4">
      <figcaption className="text-sm font-semibold">{title}</figcaption>
      <div className="mt-2 flex items-end gap-4 overflow-x-auto pb-1" role="img" aria-label={title}>
        {groups.map((g, gi) => (
          <div key={g} className="flex flex-col items-center">
            <div className="flex h-36 items-end gap-1">
              {series.map((s) => (
                <div key={s.name} className="flex flex-col items-center justify-end">
                  <span className="text-[10px] text-slate-600">{s.values[gi]}</span>
                  <div className={`w-5 rounded-t ${s.color}`} style={{ height: `${(s.values[gi] / top) * 112}px`, minHeight: s.values[gi] ? 2 : 0 }} />
                </div>
              ))}
            </div>
            <span className="mt-1 text-xs text-slate-600">{g}</span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-3 text-xs">{series.map((s) => <span key={s.name} className="flex items-center gap-1"><i className={`inline-block h-2.5 w-2.5 rounded-sm ${s.color}`} />{s.name}</span>)}</div>
    </figure>
  );
}

export default async function LearnersPage({ params, searchParams }: { params: Promise<{ offeringId: string }>; searchParams: Promise<{ tab?: string; print?: string }> }) {
  const { offeringId } = await params;
  const sp = await searchParams;
  const { canEdit, offering } = await loadOffering(offeringId);
  const d = await learnerData(offeringId);
  const tab = TABS.some((t) => t.key === sp.tab) ? sp.tab! : EXAM_TYPES.find((t) => d.exams[t]) ?? "SUMMARY";
  const c = offering.course;

  if (d.students.length === 0) return <section className="card"><p className="text-sm">Add the students first in <Link className="text-indigo-700 underline" href={`/courses/${offeringId}/setup`}>step 1</Link>.</p></section>;

  // ---- print view: one list, no navigation, signature block at the bottom (A17)
  if (sp.print === "slow" || sp.print === "fast") {
    const slow = sp.print === "slow";
    const wanted = slow ? "Slow Learner" : "Fast Learner";
    const isUni = tab === "UNI";
    const label = isUni ? "University result" : EXAM_LABEL[tab] ?? tab;
    const list = isUni
      ? d.university.filter((u) => u.category === wanted).map((u) => ({ regNo: u.regNo, name: u.name, arrears: u.arrears, mark: u.grade ?? "-", perf: u.range ?? "-" }))
      : (d.exams[tab]?.students ?? []).filter((s) => s.row.before.category === wanted).map((s) => ({ regNo: s.regNo, name: s.name, arrears: s.arrears, mark: s.row.original === null ? "-" : String(Math.round(s.row.original * 10) / 10), perf: s.row.before.performance }));
    return (
      <div className="print-sheet">
        <p className="no-print mb-3 flex gap-2"><PrintButton /><Link className="btn-light" href={`?tab=${tab}`}>Back</Link></p>
        <img src="/college-logo.jpeg" alt="JJ College of Engineering and Technology" className="mx-auto mb-2 h-auto w-full max-w-md" />
        <h2 className="text-center text-base font-semibold">{c.department.name}</h2>
        <p className="text-center text-sm">{c.code} · {c.name} · {offering.section} · {offering.academicYear}</p>
        <p className="mt-1 text-center text-sm font-semibold">{slow ? "Slow learners" : "Fast learners"} · {label} ({list.length} of {d.students.length} students)</p>
        <table className="mt-3 w-full border-collapse text-sm">
          <thead><tr>{["Sl.", "Register number", "Name", "Arrears", isUni ? "Grade" : "Marks", isUni ? "Mark range" : "Performance"].map((h) => <th key={h} className="border border-slate-400 px-2 py-1 text-left">{h}</th>)}</tr></thead>
          <tbody>{list.map((r, i) => <tr key={r.regNo}><td className="border border-slate-400 px-2 py-1">{i + 1}</td><td className="border border-slate-400 px-2 py-1">{r.regNo}</td><td className="border border-slate-400 px-2 py-1">{r.name}</td><td className="border border-slate-400 px-2 py-1">{r.arrears}</td><td className="border border-slate-400 px-2 py-1">{r.mark}</td><td className="border border-slate-400 px-2 py-1">{r.perf}</td></tr>)}</tbody>
        </table>
        {list.length === 0 && <p className="mt-2 text-sm">No students in this list.</p>}
        <div className="mt-16 flex justify-between text-sm"><p>Faculty In-Charge<br /><span className="font-medium">{d.signature.faculty}</span></p><p className="text-right">HOD<br /><span className="font-medium">{d.signature.hod}</span></p></div>
      </div>
    );
  }

  const tabLink = (k: string) => `/courses/${offeringId}/learners?tab=${k}`;
  const u = d.uniSummary;
  return (
    <div className="space-y-4">
      <section className="card">
        <h2 className="text-base font-semibold">Slow and fast learner analysis</h2>
        <p className="mt-1 text-sm text-slate-600">Fast learner: {d.t.learner.fast}% and above, below that slow. Performance: above {d.t.learner.bright}% Bright, {d.t.learner.weak}% to {d.t.learner.bright}% Average, below {d.t.learner.weak}% Weak. These limits can be changed in <Link className="text-indigo-700 underline" href={`/courses/${offeringId}/setup`}>course setup</Link>. A retest mark replaces the original mark here.</p>
        <p className="mt-3"><a className="btn-light" href={`/courses/${offeringId}/learners/export`}>Download course file (Excel)</a> <span className="ml-2 text-xs text-slate-500">Analysis, slow and fast lists, summary, university result, mark distribution and overall sheets, with the college logo and signature block.</span></p>
        <nav aria-label="Learner analysis tabs" className="mt-3 flex flex-wrap gap-2 text-sm">
          {TABS.map((t) => <Link key={t.key} href={tabLink(t.key)} className={`rounded-full border px-3 py-1 ${tab === t.key ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white hover:bg-slate-100"}`}>{t.label}</Link>)}
        </nav>
      </section>

      {EXAM_TYPES.includes(tab as (typeof EXAM_TYPES)[number]) && (
        <section className="card">
          {d.exams[tab] && d.exams[tab].students.some((x) => x.row.category === "No marks") && (
            <p role="status" className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{d.exams[tab].students.filter((x) => x.row.category === "No marks").length} student(s) have no marks and are not marked Absent, so they are in neither the slow nor the fast list. If they were absent, tick Absent for them in <Link className="underline" href={`/courses/${offeringId}/internal?exam=${tab}`}>step 3</Link>.</p>
          )}
          {!d.exams[tab] ? <p className="text-sm text-slate-600">{EXAM_LABEL[tab]} is marked as not conducted, or has no data. Open step 3 to enter it.</p> : (
            <ExamTable key={tab} offeringId={offeringId} type={tab} maxMarks={d.exams[tab].maxMarks} canEdit={canEdit}
              rows={d.exams[tab].students.map((s) => ({ studentId: s.studentId, regNo: s.regNo, name: s.name, arrears: s.arrears, total: s.total, original: s.row.original, effective: s.row.effective, retest: s.row.retest, performance: s.row.performance, category: s.row.category }))} />
          )}
        </section>
      )}
      {EXAM_TYPES.includes(tab as (typeof EXAM_TYPES)[number]) && d.exams[tab] && (
        <MeetingCard offeringId={offeringId} exam={tab} label={EXAM_LABEL[tab]} chair={offering.owner.name}
          slow={meetingList(d, tab, "slow").length} fast={meetingList(d, tab, "fast").length} retests={d.exams[tab].students.filter((s) => s.row.retest !== null).length} />
      )}

      {tab === "UNI" && (
        <section className="card">
          <div className="flex flex-wrap items-center gap-3"><h3 className="text-sm font-semibold">University result: failed grade is slow, every other grade is fast</h3>
            <Link className="btn-light" href={`?tab=UNI&print=slow`}>Print slow-learner list</Link><Link className="btn-light" href={`?tab=UNI&print=fast`}>Print fast-learner list</Link></div>
          {d.graded === 0 ? <p className="mt-2 text-sm text-slate-600">No grades yet. Enter them in step 5.</p> : (
            <>
              <p className="mt-2 text-sm">Pass percentage: <strong>{pct(d.graded ? (d.passed / d.graded) * 100 : null)}</strong> ({d.passed} of {d.graded} graded students). Slow {u.slow}, Fast {u.fast}.</p>
              <table className="mt-2 text-sm"><thead><tr className="text-left text-slate-600"><th className="pr-6">Grade</th><th className="pr-6">Students</th><th>Share</th></tr></thead>
                <tbody>{d.gradeCount.map((g) => <tr key={g.grade} className={g.isFail ? "text-red-700" : ""}><td className="pr-6">{g.grade}</td><td className="pr-6">{g.n}</td><td>{pct(d.graded ? (g.n / d.graded) * 100 : null)}</td></tr>)}</tbody></table>
              <div className="mt-3 max-h-80 overflow-auto"><table className="w-full text-sm"><thead className="sticky top-0 bg-white"><tr className="border-b border-slate-200 text-left text-slate-600"><th className="px-2 py-1.5">Register number</th><th className="px-2 py-1.5">Name</th><th className="px-2 py-1.5">Grade</th><th className="px-2 py-1.5">Mark range</th><th className="px-2 py-1.5">Category</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{d.university.map((r) => <tr key={r.studentId}><td className="px-2 py-1">{r.regNo}</td><td className="px-2 py-1">{r.name}</td><td className="px-2 py-1">{r.grade ?? "Pending"}</td><td className="px-2 py-1">{r.range ?? "-"}</td><td className={`px-2 py-1 font-medium ${r.category === "Slow Learner" ? "text-red-700" : "text-green-700"}`}>{r.category ?? "-"}</td></tr>)}</tbody></table></div>
            </>
          )}
        </section>
      )}

      {tab === "SUMMARY" && (
        <section className="card">
          <h3 className="text-sm font-semibold">Summary</h3>
          <div className="mt-2 overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 text-left text-slate-600"><th className="px-2 py-1.5">Exam</th><th className="px-2 py-1.5 text-center">Class strength</th><th className="px-2 py-1.5 text-center">Slow</th><th className="px-2 py-1.5 text-center">Fast</th><th className="px-2 py-1.5 text-center">Absent</th><th className="px-2 py-1.5 text-center">Slow %</th><th className="px-2 py-1.5 text-center">Bright (high performers)</th><th className="px-2 py-1.5 text-center">Bright %</th><th className="px-2 py-1.5 text-center">Slow before retest</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {d.summary.map((s) => <tr key={s.type}><td className="px-2 py-1 font-medium">{EXAM_LABEL[s.type]}</td><td className="px-2 py-1 text-center">{s.now.strength}</td><td className="px-2 py-1 text-center">{s.now.slow}</td><td className="px-2 py-1 text-center">{s.now.fast}</td><td className="px-2 py-1 text-center">{s.now.absent}</td><td className="px-2 py-1 text-center">{pct(s.now.slowPct)}</td><td className="px-2 py-1 text-center">{s.now.bright}</td><td className="px-2 py-1 text-center">{pct(s.now.brightPct)}</td><td className="px-2 py-1 text-center">{s.before.slow}</td></tr>)}
              <tr><td className="px-2 py-1 font-medium">University</td><td className="px-2 py-1 text-center">{u.strength}</td><td className="px-2 py-1 text-center">{u.slow}</td><td className="px-2 py-1 text-center">{u.fast}</td><td className="px-2 py-1 text-center">-</td><td className="px-2 py-1 text-center">{pct(u.strength ? (u.slow / u.strength) * 100 : null)}</td><td className="px-2 py-1 text-center">{u.high} ({d.highGrades.join(", ")})</td><td className="px-2 py-1 text-center">{pct(u.strength ? (u.high / u.strength) * 100 : null)}</td><td className="px-2 py-1 text-center">-</td></tr>
            </tbody></table></div>
          <p className="mt-2 text-xs text-slate-500">The impact analysis compares the slow count before the retest with the university result.</p>
          <Bars title="Slow and fast learners" groups={[...d.summary.map((s) => EXAM_LABEL[s.type]), "University"]} series={[{ name: "Slow", color: "bg-red-400", values: [...d.summary.map((s) => s.now.slow), u.slow] }, { name: "Fast", color: "bg-green-500", values: [...d.summary.map((s) => s.now.fast), u.fast] }]} />
          {d.summary.length > 0 && <Bars title="Mark distribution (students per range)" groups={[...MARK_BUCKETS]} series={d.summary.map((s, i) => ({ name: EXAM_LABEL[s.type], color: ["bg-indigo-400", "bg-amber-400", "bg-teal-500"][i % 3], values: MARK_BUCKETS.map((b) => s.dist[b]) }))} />}
        </section>
      )}

      {tab === "ACTION" && (
        <section className="card">
          <h3 className="text-sm font-semibold">Slow learners: mentoring and parents (for the course file)</h3>
          {await (async () => {
            const saved = await getEntries<Record<string, MentorRow>>(offeringId, "MENTOR");
            const exams = EXAM_TYPES.filter((t) => d.exams[t]);
            if (exams.length === 0) return <p className="mt-2 text-sm text-slate-600">Enter marks for a test in step 3 first.</p>;
            return exams.map((t) => {
              const rows = meetingList(d, t, "slow").map((s) => {
                const sug = suggestMentoring(s.row.original, s.arrears);
                const m = saved[t]?.[s.studentId] ?? sug;
                return { studentId: s.studentId, regNo: s.regNo, name: s.name, arrears: s.arrears, mark: s.row.original === null ? "AB" : String(Math.round(((s.row.original / 100) * d.exams[t].maxMarks) * 10) / 10), problem: m.problem, guidance: m.guidance, action: m.action };
              });
              return (
                <div key={t} className="mt-4 border-t border-slate-200 pt-3">
                  <h4 className="text-sm font-semibold">{EXAM_LABEL[t]}</h4>
                  <div className="mt-2"><ActionPlan offeringId={offeringId} exam={t} label={EXAM_LABEL[t]} rows={rows} opts={{ problems: PROBLEMS, guidance: GUIDANCE, actions: ACTIONS }} canEdit={canEdit} /></div>
                </div>
              );
            });
          })()}
        </section>
      )}

      {tab === "ASSIGN" && (
        <section className="card">
          <h3 className="text-sm font-semibold">Assignments (for the course file; they never change CO attainment)</h3>
          <p className="mt-1 text-sm text-slate-600">HOTs assignments for fast learners, out of 10. Assignment I is for the fast learners of IAT-1, Assignment II for the fast learners of IAT-2. If that test has no marks yet, every student is listed.</p>
          {await Promise.all([1, 2].map(async (no) => {
            const aud = assignmentAudience(d, no);
            const marks = await prisma.assignmentMark.findMany({ where: { number: no, student: { offeringId } }, select: { studentId: true, value: true } });
            return (
              <div key={no} className="mt-4 border-t border-slate-200 pt-3">
                <h4 className="text-sm font-semibold">Assignment {no === 1 ? "I" : "II"} <span className="font-normal text-slate-500">({aud.basis === "all" ? "all students, no test data yet" : `fast learners of ${EXAM_LABEL[aud.basis]}`})</span></h4>
                <div className="mt-2"><AssignmentGrid offeringId={offeringId} no={no} students={aud.students} initial={Object.fromEntries(marks.map((m) => [m.studentId, m.value]))} canEdit={canEdit} /></div>
              </div>
            );
          }))}
        </section>
      )}

      {tab === "OVERALL" && (
        <section className="card">
          <h3 className="text-sm font-semibold">Overall</h3>
          <p className="mt-1 text-xs text-slate-500">Internal marks (/40) = the conducted exams (retest mark where there is one) as a percentage, scaled to 40 and rounded.</p>
          <div className="mt-2 max-h-[32rem] overflow-auto"><table className="w-full text-sm">
            <thead className="sticky top-0 bg-white"><tr className="border-b border-slate-200 text-left text-slate-600"><th className="px-2 py-1.5">Register number</th><th className="px-2 py-1.5">Name</th>{EXAM_TYPES.filter((t) => d.exams[t]).map((t) => <th key={t} className="px-2 py-1.5 text-center">{EXAM_LABEL[t]} (original / retest)</th>)}<th className="px-2 py-1.5 text-center">Internal (/40)</th><th className="px-2 py-1.5 text-center">University</th><th className="px-2 py-1.5 text-center">Arrears</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{d.overall.map((r) => <tr key={r.id}><td className="px-2 py-1">{r.regNo}</td><td className="px-2 py-1">{r.name}</td>
              {EXAM_TYPES.filter((t) => d.exams[t]).map((t) => { const row = r.per[t]; const mx = d.exams[t].maxMarks; return <td key={t} className="px-2 py-1 text-center">{row?.original == null ? (row?.performance === "Absent" ? "Absent" : "-") : Math.round(((row.original / 100) * mx) * 10) / 10}{row?.retest != null ? ` / ${Math.round(((row.retest / 100) * mx) * 10) / 10}` : ""}</td>; })}
              <td className="px-2 py-1 text-center font-medium">{r.out40 ?? "-"}</td><td className="px-2 py-1 text-center">{r.grade ?? "Pending"}</td><td className="px-2 py-1 text-center">{r.arrears}</td></tr>)}</tbody></table></div>
        </section>
      )}
    </div>
  );
}
