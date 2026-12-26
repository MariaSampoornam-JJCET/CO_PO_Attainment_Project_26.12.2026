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
const BUILT = new Set(["setup", "cos", "internal", "survey", "university", "attainment", "po"]);

export function Stepper({ offeringId, done }: { offeringId: string; done: Record<string, boolean> }) {
  const path = usePathname();
  return (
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
    </nav>
  );
}
