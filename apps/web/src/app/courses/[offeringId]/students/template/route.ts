import { studentTemplate } from "@copo/excel";
import { loadOffering } from "@/lib/offering";

export async function GET(_req: Request, { params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  await loadOffering(offeringId); // same access rule as the page
  const buf = await studentTemplate();
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="student-list-template.xlsx"',
    },
  });
}
