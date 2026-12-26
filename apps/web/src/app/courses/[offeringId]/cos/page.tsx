import { prisma } from "@copo/db";
import { loadOffering, matrixColumns } from "@/lib/offering";
import { CoMatrix } from "./CoMatrix";

export default async function CosPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  const { offering, canEdit } = await loadOffering(offeringId);
  const [columns, cos] = await Promise.all([
    matrixColumns(offering.course.regulationId, offering.course.departmentId),
    prisma.cO.findMany({ where: { offeringId }, orderBy: { order: "asc" }, include: { maps: { include: { po: { select: { code: true } } } } } }),
  ]);
  const initial = cos.map((c) => ({
    id: c.id, code: c.code, text: c.text, kLevel: c.kLevel ?? "",
    map: Object.fromEntries(c.maps.filter((m) => m.level !== null).map((m) => [m.po.code, m.level])) as Record<string, number | null>,
  }));
  const hasPso = columns.some((c) => c.kind === "PSO");

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">COs and the CO-PO matrix</h2>
        <p className="mt-1 text-sm text-slate-600">
          Type each course outcome with its K-level, then mark how strongly it supports each PO/PSO: <strong>1</strong> low, <strong>2</strong> medium, <strong>3</strong> high, or <strong>-</strong> for none.
          A CO with no mapping is allowed.
        </p>
        {!hasPso && <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">No PSOs have been added for this department yet. Ask your HOD to add them. Only PO columns are shown for now.</p>}
      </div>
      <CoMatrix offeringId={offeringId} canEdit={canEdit} columns={columns.map((c) => ({ code: c.code, title: c.title }))} initial={initial} aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)} />
    </div>
  );
}
