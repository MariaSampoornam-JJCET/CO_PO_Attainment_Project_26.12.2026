import { randomUUID } from "node:crypto";
import { prisma } from "@copo/db";
import { r2025Pattern, cellKey, type Pattern, type Question as EngineQuestion } from "@copo/engine";
import type { MarksColumn } from "@copo/excel";

export type ExamTypeKey = "IAT1" | "IAT2" | "MODEL";
export const EXAMS: { type: ExamTypeKey; label: string }[] = [
  { type: "IAT1", label: "IAT-1" },
  { type: "IAT2", label: "IAT-2" },
  { type: "MODEL", label: "Model" },
];
export const isExamType = (v: unknown): v is ExamTypeKey => v === "IAT1" || v === "IAT2" || v === "MODEL";
export const examLabel = (t: ExamTypeKey) => EXAMS.find((e) => e.type === t)!.label;

const examInclude = {
  questions: {
    orderBy: { number: "asc" as const },
    include: { options: { orderBy: { label: "asc" as const }, include: { co: { select: { code: true } }, subParts: { orderBy: { order: "asc" as const } } } } },
  },
};
export type ExamFull = NonNullable<Awaited<ReturnType<typeof findExam>>>;

export const findExam = (offeringId: string, type: ExamTypeKey) =>
  prisma.exam.findUnique({ where: { offeringId_type: { offeringId, type } }, include: examInclude });

/** Spec 4.5a: the pattern is created from the regulation the first time an exam is opened. */
export async function ensureExam(offeringId: string, type: ExamTypeKey): Promise<ExamFull> {
  const found = await findExam(offeringId, type);
  if (found) return found;
  const pattern = r2025Pattern();
  // A few bulk inserts instead of ~100 nested ones: the database is far away, every round trip is slow.
  const examId = randomUUID();
  const qs: { id: string; examId: string; number: number; part: string; maxMarks: number }[] = [];
  const os: { id: string; questionId: string; label: string }[] = [];
  const sp: { optionId: string; label: string; maxMarks: number; order: number }[] = [];
  for (const q of pattern) {
    const qid = randomUUID();
    qs.push({ id: qid, examId, number: q.number, part: q.part, maxMarks: q.max });
    for (const o of q.options) {
      const oid = randomUUID();
      os.push({ id: oid, questionId: qid, label: o.label });
      o.subParts.forEach((s, i) => sp.push({ optionId: oid, label: s.label, maxMarks: s.max, order: i }));
    }
  }
  await prisma.$transaction([
    prisma.exam.create({ data: { id: examId, offeringId, type } }),
    prisma.question.createMany({ data: qs }),
    prisma.questionOption.createMany({ data: os }),
    prisma.subPart.createMany({ data: sp }),
  ]).catch(() => undefined); // a parallel request may have created it: read it below
  return (await findExam(offeringId, type))!;
}

export function toPattern(exam: ExamFull): Pattern {
  return exam.questions.map((q) => ({
    number: q.number, part: q.part as "A1" | "A3" | "B", max: q.maxMarks,
    options: q.options.map((o) => ({
      label: o.label as "-" | "a" | "b", co: o.co?.code ?? null, unit: o.unit ?? "", area: o.area ?? "", kl: o.kl ?? "", complexity: o.complexity ?? "",
      subParts: o.subParts.map((s) => ({ label: s.label, max: s.maxMarks })),
    })),
  }));
}

/** Questions in the engine's shape. Item ids are the database sub-part ids. */
export function toEngineQuestions(exam: ExamFull): EngineQuestion[] {
  return exam.questions.map((q) => ({
    id: String(q.number),
    options: q.options.map((o) => ({ key: o.label, co: o.co?.code ?? "", items: o.subParts.map((s) => ({ id: s.id, max: s.maxMarks })) })),
  }));
}

const optName = (n: number, label: string) => (label === "-" ? `Q${n}` : `Q${n}(${label})`);

/** One column per sub-part, with both the engine key and the database id. */
export function gridColumns(exam: ExamFull): (MarksColumn & { subPartId: string; questionNumber: number; optLabel: string })[] {
  return exam.questions.flatMap((q) => q.options.flatMap((o) => o.subParts.map((s) => ({
    key: cellKey(q.number, o.label, s.label), qLabel: optName(q.number, o.label), subLabel: s.label, max: s.maxMarks, co: o.co?.code ?? "",
    subPartId: s.id, questionNumber: q.number, optLabel: o.label,
  }))));
}
