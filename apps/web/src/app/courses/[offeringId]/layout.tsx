import { AppHeader } from "@/components/AppHeader";
import { loadOffering, stepProgress } from "@/lib/offering";
import { Stepper } from "./Stepper";

export default async function CourseLayout({ children, params }: { children: React.ReactNode; params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  const { user, offering, isOwner, canEdit } = await loadOffering(offeringId);
  const p = await stepProgress(offeringId);
  const c = offering.course;

  return (
    <>
      <div className="no-print"><AppHeader user={user} /></div>
      <div className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h1 className="text-lg font-semibold">{c.code} · {c.name}</h1>
            <a className="btn-light text-sm" href={`/courses/${offeringId}/export`} title="All seven steps in one Excel file">Download 7-step workbook (Excel)</a>
          </div>
          <p className="text-sm text-slate-600">{c.department.name} · {offering.section} · {offering.academicYear} · {c.regulation.code} · Faculty: {offering.owner.name}</p>
          <Stepper offeringId={offeringId} done={{ setup: p.setup, cos: p.cosDone, internal: p.internalDone, survey: p.surveyDone, university: p.seeDone }} />
        </div>
      </div>
      {!canEdit && (
        <div className="no-print mx-auto mt-4 max-w-5xl px-4">
          <p role="status" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {!isOwner ? "You are viewing this course as HOD. It is read-only." : "This course is archived and read-only. Reopen it in Course setup to make changes."}
          </p>
        </div>
      )}
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </>
  );
}
