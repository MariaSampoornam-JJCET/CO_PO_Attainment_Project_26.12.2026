import { prisma } from "@copo/db";
import { internalPctFromSeeWeight, resolveThresholds } from "@copo/engine";
import { loadOffering } from "@/lib/offering";
import { DetailsForm } from "./DetailsForm";
import { StudentManager } from "./StudentManager";
import { SettingsForm } from "./SettingsForm";
import { ArchiveButton } from "./ArchiveButton";

export default async function SetupPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  const { offering, isOwner, canEdit } = await loadOffering(offeringId);
  const students = await prisma.student.findMany({ where: { offeringId }, orderBy: { regNo: "asc" }, select: { id: true, regNo: true, name: true, arrears: true } });
  const t = resolveThresholds(offering.thresholds, offering.course.regulation.poTargetPct);

  return (
    <div className="space-y-6">
      <section className="card">
        <h2 className="text-base font-semibold">Course details</h2>
        <DetailsForm offeringId={offeringId} canEdit={canEdit}
          values={{ code: offering.course.code, name: offering.course.name, academicYear: offering.academicYear, semesterType: offering.semesterType, yearSem: offering.yearSem, section: offering.section, batch: offering.batch ?? "" }} />
      </section>

      <section className="card">
        <h2 className="text-base font-semibold">Student list <span className="font-normal text-slate-500">({students.length} students)</span></h2>
        <p className="mt-1 text-sm text-slate-600">Upload an Excel or CSV file, or paste from Excel. Required columns: Register Number and Name. Arrears is optional.</p>
        <StudentManager offeringId={offeringId} canEdit={canEdit} students={students} />
      </section>

      <section className="card">
        <details>
          <summary className="cursor-pointer text-base font-semibold">Settings <span className="font-normal text-slate-500">(defaults are filled in, change only if your course needs it)</span></summary>
          <SettingsForm offeringId={offeringId} canEdit={canEdit} regulationCode={offering.course.regulation.code}
            values={{ internalPct: internalPctFromSeeWeight(offering.seeWeight), seeMethod: offering.seeMethod, ...t }} />
        </details>
      </section>

      {isOwner && (
        <section className="card">
          <h2 className="text-base font-semibold">{offering.status === "OPEN" ? "Archive this course" : "Reopen this course"}</h2>
          <p className="mt-1 text-sm text-slate-600">{offering.status === "OPEN" ? "An archived course becomes read-only. You can reopen it later." : "Reopening lets you change the course again."}</p>
          <ArchiveButton offeringId={offeringId} archived={offering.status === "CLOSED"} />
        </section>
      )}
    </div>
  );
}
