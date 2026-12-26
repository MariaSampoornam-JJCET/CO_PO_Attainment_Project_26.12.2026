import { prisma } from "@copo/db";
import { buildMarksTemplate } from "@copo/excel";
import { loadOffering } from "@/lib/offering";
import { findExam, gridColumns, isExamType, examLabel } from "@/lib/exam";

export async function GET(req: Request, { params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  const { canEdit, offering } = await loadOffering(offeringId);
  if (!canEdit) return new Response("Not found", { status: 404 });
  const t = new URL(req.url).searchParams.get("exam");
  if (!isExamType(t)) return new Response("Unknown exam", { status: 400 });
  const exam = await findExam(offeringId, t);
  if (!exam) return new Response("Open the exam first", { status: 400 });
  const students = await prisma.student.findMany({ where: { offeringId }, orderBy: { regNo: "asc" }, select: { regNo: true, name: true } });
  const buf = await buildMarksTemplate(students, gridColumns(exam), `${offering.course.code} ${examLabel(t)}`);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${offering.course.code}_${examLabel(t)}_marks_template.xlsx"`,
    },
  });
}
