import { prisma } from "@copo/db";
import {
  coSurvey, coTarget, questionPct, surveyTotal, coAttained, directAttainment, internalAttainment, poAttainment, resolveThresholds, seeByGradeCriteria,
  type ExamInput, type MappingMatrix, type SurveyCounts,
} from "@copo/engine";
import { matrixColumns } from "./offering";

export type CoRow = {
  code: string; text: string;
  internal: number | null; internalPct: number | null; eligible: number; above: number;
  survey: number | null; surveyPct: number | null;
  directInternal: number | null; see: number | null; overall: number | null;
  avgMapping: number | null; target: number | null; attained: boolean | null;
  provisional: boolean; reasons: string[];
};

const ZERO: SurveyCounts = { n5: 0, n4: 0, n3: 0, n2: 0, n1: 0 };

/** Everything the CO and PO attainment screens show, from the stored data (spec 5). Nothing is rounded here. */
export async function courseAttainment(offeringId: string) {
  const off = await prisma.courseOffering.findUniqueOrThrow({
    where: { id: offeringId },
    include: {
      course: { include: { regulation: { include: { grades: true } } } },
      cos: { orderBy: { order: "asc" }, include: { maps: { include: { po: { select: { code: true } } } } } },
      surveyEntries: { orderBy: [{ coId: "asc" }, { slot: "asc" }] },
      surveyLink: true,
      exams: { where: { conducted: true, entryMode: "QUESTION_WISE" }, include: { questions: { include: { options: { include: { co: { select: { code: true } }, subParts: { select: { id: true, maxMarks: true } } } } } } } },
    },
  });
  const reg = off.course.regulation;
  const t = resolveThresholds(off.thresholds, reg.poTargetPct);
  const coCodes = off.cos.map((c) => c.code);
  const examIds = off.exams.map((e) => e.id);

  const [students, marks, examRows, responses, see] = await Promise.all([
    prisma.student.findMany({ where: { offeringId }, select: { id: true } }),
    examIds.length ? prisma.mark.findMany({ where: { examId: { in: examIds } }, select: { examId: true, studentId: true, subPartId: true, value: true } }) : Promise.resolve([]),
    examIds.length ? prisma.examStudent.findMany({ where: { examId: { in: examIds } }, select: { examId: true, studentId: true, absent: true } }) : Promise.resolve([]),
    prisma.surveyResponse.findMany({ where: { offeringId }, select: { ratings: true } }),
    prisma.seeResult.findMany({ where: { student: { offeringId } }, select: { grade: true } }),
  ]);

  // ---- internal (spec 5.1)
  const byExamStudent = new Map<string, Record<string, number | null>>();
  for (const m of marks) {
    const k = `${m.examId}:${m.studentId}`;
    const o = byExamStudent.get(k) ?? {};
    o[m.subPartId] = m.value;
    byExamStudent.set(k, o);
  }
  const absent = new Set(examRows.filter((r) => r.absent).map((r) => `${r.examId}:${r.studentId}`));
  const inputs: ExamInput[] = off.exams.map((e) => ({
    id: e.id, conducted: true, entryMode: "QUESTION_WISE",
    questions: e.questions.map((q) => ({ id: String(q.number), options: q.options.map((o) => ({ key: o.label, co: o.co?.code ?? "", items: o.subParts.map((s) => ({ id: s.id, max: s.maxMarks })) })) })),
    students: students.map((s) => ({ studentId: s.id, absent: absent.has(`${e.id}:${s.id}`), marks: byExamStudent.get(`${e.id}:${s.id}`) ?? {} })),
  }));
  const internal = internalAttainment(inputs, coCodes, t);

  // ---- survey (spec 5.2): online answers come from the responses, typed counts from the entries
  const online = new Map<string, SurveyCounts>();
  for (const r of responses) {
    const rt = (r.ratings ?? {}) as Record<string, number>;
    for (const [entryId, v] of Object.entries(rt)) {
      if (![1, 2, 3, 4, 5].includes(v)) continue;
      const c = online.get(entryId) ?? { ...ZERO };
      (c as any)[`n${v}`]++;
      online.set(entryId, c);
    }
  }
  const countsOf = (e: (typeof off.surveyEntries)[number]): SurveyCounts =>
    e.source === "ONLINE" ? online.get(e.id) ?? { ...ZERO } : { n5: e.cVeryHigh, n4: e.cHigh, n3: e.cAverage, n2: e.cBelowAverage, n1: e.cLow };

  // ---- university result (spec 5.3)
  const cut = reg.grades.find((g) => g.grade === (reg.seeCutGrade ?? "B"));
  const rules = reg.grades.map((g) => ({ grade: g.grade, aboveCut: !g.isFail && !!cut && g.gradePoint >= cut.gradePoint }));
  const seeResult = seeByGradeCriteria(see.map((s) => s.grade), rules, t.levels);

  // ---- per CO
  const columns = await matrixColumns(reg.id, off.course.departmentId);
  const colCodes = columns.map((c) => c.code);
  const matrix: MappingMatrix = {};
  for (const co of off.cos) matrix[co.code] = Object.fromEntries(co.maps.map((m) => [m.po.code, m.level]));

  const surveyDetail: { co: string; questions: { text: string; counts: SurveyCounts; total: number; pct: number | null }[]; pct: number | null; level: number | null }[] = [];
  const rows: CoRow[] = off.cos.map((co) => {
    const i = internal.perCo[co.code];
    const qs = off.surveyEntries.filter((e) => e.coId === co.id && e.text.trim() !== "").map(countsOf);
    const sv = coSurvey(qs, t.levels);
    surveyDetail.push({ co: co.code, questions: off.surveyEntries.filter((e) => e.coId === co.id && e.text.trim() !== "").map((e) => { const c = countsOf(e); return { text: e.text, counts: c, total: surveyTotal(c), pct: questionPct(c) }; }), pct: sv.pct, level: sv.level });
    const d = directAttainment(i?.level ?? null, sv.level, seeResult.level, off.seeWeight);
    const ct = reg.coTargetPct ? coTarget(co.code, matrix, colCodes, reg.coTargetPct) : { avgMapping: null, target: null };
    return {
      code: co.code, text: co.text,
      internal: i?.level ?? null, internalPct: i?.classPct ?? null, eligible: i?.eligible ?? 0, above: i?.above ?? 0,
      survey: sv.level, surveyPct: sv.pct,
      directInternal: d.directInternal, see: seeResult.level, overall: d.overall,
      avgMapping: ct.avgMapping, target: ct.target, attained: coAttained(d.overall, ct.target),
      provisional: d.provisional, reasons: d.reasons,
    };
  });

  const overall = Object.fromEntries(rows.map((r) => [r.code, r.overall]));
  const po = poAttainment(colCodes, coCodes, matrix, overall, t.poTargetPct);

  return {
    off, reg, t, columns, rows, po, matrix, surveyDetail, seeResult, seeCount: see.length, studentCount: students.length,
    internalStudents: internal.includedStudents.length, issues: internal.issues.length,
    examCount: off.exams.length, responses: responses.length,
    // Conducted exams where nobody has marks yet: the figures use the other exams only.
    emptyExams: off.exams.filter((e) => !marks.some((m) => m.examId === e.id && m.value !== null)).map((e) => ({ IAT1: "IAT-1", IAT2: "IAT-2", MODEL: "Model" } as Record<string, string>)[e.type] ?? e.type),
    hasCoTarget: !!reg.coTargetPct, seeWeight: off.seeWeight,
  };
}
export type CourseAttainment = Awaited<ReturnType<typeof courseAttainment>>;
