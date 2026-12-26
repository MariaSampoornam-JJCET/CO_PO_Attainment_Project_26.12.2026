import { coTemplate } from "@copo/excel";
import { loadOffering, matrixColumns } from "@/lib/offering";

export async function GET(_req: Request, { params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  const { offering } = await loadOffering(offeringId);
  const cols = await matrixColumns(offering.course.regulationId, offering.course.departmentId);
  const buf = await coTemplate(cols.map((c) => c.code), offering.course.code);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${offering.course.code}-co-po-template.xlsx"`,
    },
  });
}
