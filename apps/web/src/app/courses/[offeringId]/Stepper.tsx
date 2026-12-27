"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const STEPS = [
  { key: "setup", label: "1. Course setup" },
  { key: "cos", label: "2. COs and CO-PO matrix" },
  { key: "internal", label: "3. Internal assessment" },
  { key: "survey", label: "4. Course end survey" },
  { key: "university", label: "5. University result" },
  { key: "attainment", label: "6. CO attainment" },
  { key: "po", label: "7. PO attainment" },
];
/** One plain sentence per step: what to do here and what comes next (spec A19). */
const GUIDE: Record<string, { what: string; next?: string }> = {
  setup: { what: "Check the course details and upload the student list (register number, name, arrears). Then go to step 2.", next: "cos" },
  cos: { what: "Enter the course outcomes (CO) with their K level, then tick the CO-PO matrix. \"Suggest mapping\" fills it in for you to correct.", next: "internal" },
  internal: { what: "For each test, check the question pattern, then type the marks or upload the Excel. Tests that were not conducted can be switched off.", next: "survey" },
  survey: { what: "Two questions per CO. Share the link or QR code with the students after the Model exam, and close the survey when it is done.", next: "university" },
  university: { what: "Enter the university grades when the result is out. Steps 6 and 7 open after this.", next: "attainment" },
  attainment: { what: "The CO attainment for this course. Provisional means the survey or the university result is not complete yet.", next: "po" },
  po: { what: "The PO and PSO attainment and whether each target is reached. Download the 7-step workbook above for the course file." },
  file: { what: "Your course file checklist (21 sections) and the records it needs: flipped classes, project reviews and content beyond the syllabus. Items made by the app tick themselves." },
  learners: { what: "Slow and fast learners for every test, with the circular, minutes, retest sheet, assignments and the Excel course file." },
};
const BUILT = new Set(["setup", "cos", "internal", "survey", "university", "attainment", "po"]);

export function Stepper({ offeringId, done }: { offeringId: string; done: Record<string, boolean> }) {
  const path = usePathname();
  const current = STEPS.find((x) => path.endsWith(`/${x.key}`))?.key ?? (path.endsWith("/learners") ? "learners" : path.endsWith("/file") ? "file" : null);
  const g = current ? GUIDE[current] : null;
  const nextLocked = g?.next === "attainment" && !done.university;
  return (
    <>
    <nav aria-label="Course steps" className="mt-3 flex flex-wrap gap-2 text-sm">
      {STEPS.map((s) => {
        const active = path.endsWith(`/${s.key}`);
        const mark = done[s.key] ? "✓ " : "";
        const locked = (s.key === "attainment" || s.key === "po") && !done.university;
        if (locked)
          return <span key={s.key} title="Available after the university result is entered" className="rounded-full border border-dashed border-slate-300 px-3 py-1 text-slate-400">{s.label} (after university result)</span>;
        if (!BUILT.has(s.key))
          return <span key={s.key} title="This step is built in a later release" className="rounded-full border border-dashed border-slate-300 px-3 py-1 text-slate-400">{s.label}</span>;
        return (
          <Link key={s.key} href={`/courses/${offeringId}/${s.key}`}
            className={`rounded-full border px-3 py-1 ${active ? "border-indigo-600 bg-indigo-600 text-white" : done[s.key] ? "border-green-300 bg-green-50 text-green-800 hover:bg-green-100" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}>
            {mark}{s.label}
          </Link>
        );
      })}
      <Link href={`/courses/${offeringId}/learners`} className={`rounded-full border px-3 py-1 ${path.endsWith("/learners") ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"}`}>Learner analysis</Link>
      <Link href={`/courses/${offeringId}/file`} className={`rounded-full border px-3 py-1 ${path.endsWith("/file") ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"}`}>Course file</Link>
    </nav>
    {g && (
      <p className="mt-2 rounded-md bg-indigo-50 px-3 py-2 text-sm text-indigo-900">
        <strong>What to do here:</strong> {g.what}
        {g.next && !nextLocked && <> <Link className="ml-1 font-medium underline" href={`/courses/${offeringId}/${g.next}`}>Next step →</Link></>}
      </p>
    )}
    </>
  );
}
