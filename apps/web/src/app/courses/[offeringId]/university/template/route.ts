import { prisma } from "@copo/db";
import { gradeTemplate } from "@copo/excel";
import { loadOffering } from "@/lib/offering";

export async function GET(_req: Request, { params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  const { offering } = await loadOffering(offeringId);
  const students = await prisma.student.findMany({ where: { offeringId }, orderBy: { regNo: "asc" }, select: { regNo: true, name: true } });
  const buf = await gradeTemplate(students, offering.course.code);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${offering.course.code}-university-grades.xlsx"`,
    },
  });
}
