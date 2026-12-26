import { buildWorkbook7 } from "@copo/excel";
import { loadOffering } from "@/lib/offering";
import { courseAttainment } from "@/lib/attainment";
import { learnerData, docHeader } from "@/lib/learners";
import { ensureExam, gridColumns, findExam, EXAMS } from "@/lib/exam";
import { examData } from "@/lib/exam-data";
import { LOGO } from "@/lib/logo";

/** The 7-step workbook (spec 7.1). Read-only, so the department HOD can download it too. */
export async function GET(_req: Request, { params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  await loadOffering(offeringId);
  const [a, d] = await Promise.all([courseAttainment(offeringId), learnerData(offeringId)]);
  const h = docHeader(d);
  const sem = h.yearSem.split("/");

  const exams: Parameters<typeof buildWorkbook7>[0]["exams"] = [];
  for (const e of EXAMS) {
    const full = await findExam(offeringId, e.type);
    if (!full || !full.conducted || full.entryMode !== "QUESTION_WISE") continue;
    const x = await examData(full, offeringId);
    if (!x.hasMarks) continue;
    const cols = gridColumns(full);
    const absent = new Set(x.absentIds);
    exams.push({
      label: e.label, maxMarks: full.maxMarks,
      cols: cols.map((c) => ({ label: c.subLabel === "-" || c.subLabel === "" ? c.qLabel : `${c.qLabel}.${c.subLabel}`, sub: c.subLabel, max: c.max, co: c.co })),
      students: x.students.map((s) => ({
        regNo: s.regNo, name: s.name, absent: absent.has(s.id),
        cells: cols.map((c) => x.marksByStudent[`${s.id}:${c.subPartId}`] ?? null),
        total: x.totals[s.id] ?? null,
        coPct: Object.fromEntries(x.coCodes.map((co) => [co, x.result.studentPct[s.id]?.[co] ?? null])),
      })),
      perCo: x.coCodes.map((co) => { const p = x.result.perCo[co]; return { co, eligible: p?.eligible ?? 0, above: p?.above ?? 0, pct: p?.classPct ?? null, level: p?.level ?? null }; }),
    });
  }

  const cut = a.reg.seeCutGrade ?? "B";
  const cutPoint = a.reg.grades.find((g) => g.grade === cut)?.gradePoint ?? 0;
  const seeRows = d.university.map((u) => ({ regNo: u.regNo, name: u.name, grade: u.grade, counted: !u.grade ? "-" : a.reg.grades.some((g) => g.grade === u.grade && !g.isFail && g.gradePoint >= cutPoint) ? "Yes" : "No" }));
  const t = a.t;
  const buf = await buildWorkbook7({
    dept: h.dept, courseCode: h.courseCode, courseName: h.courseName,
    classLine: `Batch : ${h.academicYear}     Sem : ${sem[1]?.trim() ?? ""}     Year : ${sem[0].trim()}-${h.section.split("-").pop()!.trim()}`,
    faculty: d.signature.faculty, hod: d.signature.hod, logo: Buffer.from(LOGO.base64, "base64"), seeWeight: a.seeWeight,
    details: [["Course", `${h.courseCode} - ${h.courseName}`], ["Academic year", `${h.academicYear} (${h.semType})`], ["Year / Semester", h.yearSem], ["Section", h.section], ["Regulation", a.reg.code], ["Course handling faculty", d.signature.faculty]],
    cos: a.off.cos.map((c) => ({ code: c.code, text: c.text, kl: c.kLevel ?? "" })),
    columns: a.columns.map((c) => c.code), matrix: a.matrix,
    levels: { l3: t.levels.l3, l2: t.levels.l2, l1: t.levels.l1, studentCoPct: t.studentCoPct, poTargetPct: t.poTargetPct, coTargetPct: a.reg.coTargetPct ?? null },
    exams,
    survey: a.surveyDetail.map((s) => ({ co: s.co, questions: s.questions, pct: s.pct, level: s.level })),
    see: a.seeCount > 0 ? {
      cutGrade: cut, graded: a.seeResult.graded, above: seeRows.filter((r) => r.counted === "Yes").length, pct: a.seeResult.classPct, level: a.seeResult.level,
      rows: seeRows,
      gradeTable: a.reg.grades.map((g) => ({ grade: g.grade, range: g.markRange, points: g.gradePoint, fail: g.isFail })),
    } : null,
    attainment: a.rows.map((r) => ({ code: r.code, text: r.text, internal: r.internal, survey: r.survey, directInternal: r.directInternal, see: r.see, overall: r.overall, avgMapping: r.avgMapping, target: r.target, attained: r.attained, provisional: r.provisional })),
    po: a.po,
  });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${h.courseCode}-${h.section}-${h.academicYear}-COPO.xlsx"` },
  });
}
