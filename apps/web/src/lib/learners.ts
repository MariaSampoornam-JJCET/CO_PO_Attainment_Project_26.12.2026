import { prisma } from "@copo/db";
import { chooseOption, distribution, internalOutOf40, learnerRow, resolveThresholds, summarise, universityCategory, type LearnerRow } from "@copo/engine";

export const EXAM_TYPES = ["IAT1", "IAT2", "MODEL"] as const;
export const EXAM_LABEL: Record<string, string> = { IAT1: "IAT-1", IAT2: "IAT-2", MODEL: "Model" };

export type StudentExam = { studentId: string; regNo: string; name: string; arrears: number; total: number | null; row: LearnerRow };

/** Everything the learner analysis screens need (spec 4.10 and 6). Marks are turned into a percentage of the exam maximum. */
export async function learnerData(offeringId: string) {
  const off = await prisma.courseOffering.findUniqueOrThrow({
    where: { id: offeringId },
    include: {
      owner: { select: { name: true, designation: true } },
      course: { include: { department: { select: { name: true, shortName: true, hodName: true } }, regulation: { include: { grades: { orderBy: { order: "asc" } } } } } },
      exams: { where: { conducted: true }, include: { questions: { include: { options: { include: { subParts: { select: { id: true, maxMarks: true } } } } } } } },
    },
  });
  const t = resolveThresholds(off.thresholds, off.course.regulation.poTargetPct);
  const examIds = off.exams.map((e) => e.id);
  const [students, marks, rows, see] = await Promise.all([
    prisma.student.findMany({ where: { offeringId }, orderBy: { regNo: "asc" }, select: { id: true, regNo: true, name: true, arrears: true } }),
    examIds.length ? prisma.mark.findMany({ where: { examId: { in: examIds } }, select: { examId: true, studentId: true, subPartId: true, value: true } }) : Promise.resolve([]),
    examIds.length ? prisma.examStudent.findMany({ where: { examId: { in: examIds } } }) : Promise.resolve([]),
    prisma.seeResult.findMany({ where: { student: { offeringId } }, select: { studentId: true, grade: true } }),
  ]);

  const marksOf = new Map<string, Record<string, number | null>>();
  for (const m of marks) { const k = `${m.examId}:${m.studentId}`; const o = marksOf.get(k) ?? {}; o[m.subPartId] = m.value; marksOf.set(k, o); }
  const rowOf = new Map(rows.map((r) => [`${r.examId}:${r.studentId}`, r]));

  const exams: Record<string, { id: string; maxMarks: number; entryMode: string; students: StudentExam[] }> = {};
  for (const e of off.exams) {
    const questions = e.questions.map((q) => ({ id: String(q.number), options: q.options.map((o) => ({ key: o.label, co: "", items: o.subParts.map((s) => ({ id: s.id, max: s.maxMarks })) })) }));
    exams[e.type] = {
      id: e.id, maxMarks: e.maxMarks, entryMode: e.entryMode,
      students: students.map((s) => {
        const r = rowOf.get(`${e.id}:${s.id}`);
        const m = marksOf.get(`${e.id}:${s.id}`) ?? {};
        let total: number | null = null;
        if (e.entryMode === "TOTAL_ONLY") total = r?.totalMarks ?? null;
        else if (Object.values(m).some((v) => typeof v === "number")) {
          total = 0;
          for (const q of questions) { const { option } = chooseOption(q, m); total += option.items.reduce((a, i) => a + (typeof m[i.id] === "number" ? (m[i.id] as number) : 0), 0); }
        }
        const pct = (v: number | null | undefined) => (typeof v === "number" ? (v / e.maxMarks) * 100 : null);
        return { studentId: s.id, regNo: s.regNo, name: s.name, arrears: s.arrears, total, row: learnerRow({ absent: !!r?.absent, original: pct(total), retest: pct(r?.improvementRetest) }, t.learner) };
      }),
    };
  }

  // A conducted exam with nothing entered yet (no marks, no absentees, no retest) is left out, so it does not show a class of "No marks".
  for (const [k, v] of Object.entries(exams)) if (v.students.every((x) => x.row.category === "No marks")) delete exams[k];

  // University: grade, slow or fast by failed grade, and the mark-range bucket of the grade.
  const gradeOf = new Map(see.map((s) => [s.studentId, s.grade]));
  const gm = new Map(off.course.regulation.grades.map((g) => [g.grade, g]));
  const university = students.map((s) => {
    const grade = gradeOf.get(s.id) ?? null;
    const g = grade ? gm.get(grade) : undefined;
    return { studentId: s.id, regNo: s.regNo, name: s.name, arrears: s.arrears, grade, isFail: g?.isFail ?? false, range: g ? (g.isFail ? "Fail (below 50)" : g.markRange) : null, category: g ? universityCategory(g.isFail) : null };
  });
  const gradeCount = off.course.regulation.grades.map((g) => ({ grade: g.grade, isFail: g.isFail, n: university.filter((u) => u.grade === g.grade).length }));
  const graded = university.filter((u) => u.grade).length;
  const passed = university.filter((u) => u.grade && !u.isFail).length;
  const highGrades = off.course.regulation.grades.filter((g) => !g.isFail).slice(0, 3).map((g) => g.grade); // top three grades

  const summary = EXAM_TYPES.filter((x) => exams[x]).map((x) => ({
    type: x, now: summarise(exams[x].students.map((s) => s.row)), before: summarise(exams[x].students.map((s) => s.row), "before"),
    dist: distribution(exams[x].students.map((s) => s.row.effective)),
  }));
  const overall = students.map((s) => {
    const per = Object.fromEntries(EXAM_TYPES.map((x) => [x, exams[x]?.students.find((q) => q.studentId === s.id)?.row ?? null]));
    return { ...s, per, grade: gradeOf.get(s.id) ?? null, out40: internalOutOf40(EXAM_TYPES.filter((x) => exams[x]).map((x) => per[x]?.effective ?? null)) };
  });

  return {
    off, t, students, exams, university, gradeCount, graded, passed, highGrades, summary, overall,
    uniSummary: { strength: students.length, slow: university.filter((u) => u.category === "Slow Learner").length, fast: university.filter((u) => u.category === "Fast Learner").length, high: university.filter((u) => u.grade && highGrades.includes(u.grade)).length },
    signature: { faculty: `${off.owner.name}, ${off.owner.designation}/${off.course.department.shortName}`, hod: `${off.course.department.hodName ? off.course.department.hodName + ", " : ""}HOD/${off.course.department.shortName}` },
  };
}
export type LearnerData = Awaited<ReturnType<typeof learnerData>>;

export const ASSIGNMENT_MAX = 10;
export const ASSIGNMENT_EXAM: Record<number, (typeof EXAM_TYPES)[number]> = { 1: "IAT1", 2: "IAT2" };

/** Students of a learner meeting. A student counts by the mark in the test itself (before any retest), so the list stays the same after the retest. */
export function meetingList(d: LearnerData, exam: string, kind: "slow" | "fast") {
  const want = kind === "slow" ? "Slow Learner" : "Fast Learner";
  return (d.exams[exam]?.students ?? []).filter((s) => s.row.before.category === want);
}

/** Assignment audience: the fast learners of the matching test. If that test has no data yet, every student is listed. */
export function assignmentAudience(d: LearnerData, no: number) {
  const ex = d.exams[ASSIGNMENT_EXAM[no]];
  if (!ex) return { basis: "all" as const, students: d.students.map((s) => ({ studentId: s.id, regNo: s.regNo, name: s.name })) };
  return { basis: ASSIGNMENT_EXAM[no], students: ex.students.filter((s) => s.row.before.category === "Fast Learner").map((s) => ({ studentId: s.studentId, regNo: s.regNo, name: s.name })) };
}

export function docHeader(d: LearnerData) {
  const c = d.off.course;
  return { dept: /^department/i.test(c.department.name) ? c.department.name : `Department of ${c.department.name}`, courseCode: c.code, courseName: c.name, yearSem: d.off.yearSem, section: d.off.section, academicYear: d.off.academicYear, semType: d.off.semesterType, faculty: d.signature.faculty, hod: d.signature.hod };
}
