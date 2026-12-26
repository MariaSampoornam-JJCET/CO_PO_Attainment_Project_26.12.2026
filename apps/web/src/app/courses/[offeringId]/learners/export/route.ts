import { buildLearnerBook } from "@copo/excel";
import { MARK_BUCKETS } from "@copo/engine";
import { loadOffering } from "@/lib/offering";
import { EXAM_LABEL, EXAM_TYPES, docHeader, learnerData } from "@/lib/learners";
import { LOGO } from "@/lib/logo";

/** Course-file Excel of the learner analysis. Read-only, so the department HOD can download it too. */
export async function GET(_req: Request, { params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  await loadOffering(offeringId);
  const d = await learnerData(offeringId);
  const h = docHeader(d);
  const types = EXAM_TYPES.filter((t) => d.exams[t]);
  const sem = h.yearSem.split("/");
  const buf = await buildLearnerBook({
    dept: h.dept, courseCode: h.courseCode, courseName: h.courseName,
    classLine: `Batch : ${h.academicYear}     Sem : ${sem[1]?.trim() ?? ""}     Year : ${sem[0].trim()}-${h.section.split("-").pop()!.trim()}`,
    faculty: d.signature.faculty, hod: d.signature.hod, logo: Buffer.from(LOGO.base64, "base64"),
    limits: d.t.learner, buckets: [...MARK_BUCKETS],
    exams: types.map((t) => ({
      label: EXAM_LABEL[t], maxMarks: d.exams[t].maxMarks,
      rows: d.exams[t].students.map((s) => ({ regNo: s.regNo, name: s.name, arrears: s.arrears, original: s.row.original, retest: s.row.retest, performance: s.row.performance, category: s.row.category, beforeCategory: s.row.before.category, beforePerformance: s.row.before.performance })),
    })),
    summary: d.summary.map((s) => ({ label: EXAM_LABEL[s.type], strength: s.now.strength, slow: s.now.slow, fast: s.now.fast, absent: s.now.absent, noMarks: s.now.noMarks, bright: s.now.bright, slowBefore: s.before.slow })),
    university: d.graded > 0 ? { rows: d.university.map((u) => ({ regNo: u.regNo, name: u.name, arrears: u.arrears, grade: u.grade, range: u.range, category: u.category })), gradeCounts: d.gradeCount, graded: d.graded, passed: d.passed, highGrades: d.highGrades } : null,
    distribution: d.summary.map((s) => ({ label: EXAM_LABEL[s.type], buckets: s.dist })),
    overall: d.overall.map((r) => ({
      regNo: r.regNo, name: r.name, out40: r.out40, grade: r.grade, arrears: r.arrears,
      perExam: types.map((t) => { const row = r.per[t]; const mx = d.exams[t].maxMarks; const f = (v: number) => String(Math.round(((v / 100) * mx) * 10) / 10); return row?.original == null ? (row?.performance === "Absent" ? "A" : "") : f(row.original) + (row.retest != null ? ` / ${f(row.retest)}` : ""); }),
    })),
  });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${h.courseCode}-learner-analysis.xlsx"` },
  });
}
