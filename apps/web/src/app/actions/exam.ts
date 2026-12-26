"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { checkMark, validatePattern, type Pattern } from "@copo/engine";
import { MAX_UPLOAD_BYTES, parseMarksFile, parsePaper, type MarksPreview, type PaperPreview } from "@copo/excel";
import { editableOffering } from "@/lib/offering";
import { ensureExam, findExam, gridColumns, isExamType, toPattern, type ExamTypeKey } from "@/lib/exam";

/** A server action must never crash the page: a lost database connection becomes a message the faculty can read. */
function guard<A extends unknown[], R extends { error?: string } | undefined>(fn: (...a: A) => Promise<R>) {
  return async (...a: A): Promise<R> => {
    try {
      return await fn(...a);
    } catch (e) {
      if (typeof (e as { digest?: unknown })?.digest === "string" && /^NEXT_/.test((e as { digest: string }).digest)) throw e; // not-found and redirects
      console.error(e);
      return { error: "The connection to the database was interrupted. Nothing was lost. Please try again in a moment." } as R;
    }
  };
}

type Msg = { error?: string; ok?: string };
const refresh = (id: string) => revalidatePath(`/courses/${id}/internal`);

async function ctx(offeringId: string, type: string) {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error } as const;
  if (!isExamType(type)) return { error: "Unknown exam." } as const;
  return { r, type: type as ExamTypeKey } as const;
}

/** Writes a pattern into an existing exam. Shapes (questions, options, maxima of a question) never change. */
async function applyPattern(examId: string, offeringId: string, pattern: Pattern): Promise<string | null> {
  const [exam, cos] = await Promise.all([
    prisma.exam.findUnique({ where: { id: examId }, include: { questions: { include: { options: { include: { subParts: true } } } } } }),
    prisma.cO.findMany({ where: { offeringId }, select: { id: true, code: true } }),
  ]);
  if (!exam) return "The exam was not found.";
  const coId = new Map(cos.map((c) => [c.code, c.id]));
  const ops: any[] = [];

  for (const q of exam.questions) {
    const pq = pattern.find((p) => p.number === q.number);
    if (!pq) return `Question ${q.number} is missing.`;
    for (const o of q.options) {
      const po = pq.options.find((x) => x.label === o.label);
      if (!po) return `Q${q.number}(${o.label}) is missing.`;
      const labels = new Set<string>();
      for (const s of po.subParts) {
        const l = String(s.label).trim();
        if (!l || labels.has(l)) return `Q${q.number}: part labels must be different and not empty.`;
        if (!Number.isFinite(s.max) || s.max < 0 || s.max > 100) return `Q${q.number}: a part has an invalid maximum.`;
        labels.add(l);
      }
      const keepLabels = new Set(po.subParts.map((s) => String(s.label).trim()));
      const removed = o.subParts.filter((s) => !keepLabels.has(s.label));
      if (removed.length) {
        const withMarks = await prisma.mark.count({ where: { subPartId: { in: removed.map((s) => s.id) }, value: { not: null } } });
        if (withMarks > 0) return `Q${q.number}(${o.label}): you removed a part that already has marks. Clear those marks first.`;
        ops.push(prisma.mark.deleteMany({ where: { subPartId: { in: removed.map((s) => s.id) } } }));
        ops.push(prisma.subPart.deleteMany({ where: { id: { in: removed.map((s) => s.id) } } }));
      }
      // Only write what changed: every statement is a slow round trip to the remote database.
      const next = { coId: po.co ? coId.get(po.co) ?? null : null, unit: po.unit.trim() || null, area: po.area.trim() || null, kl: po.kl.trim() || null, complexity: po.complexity.trim() || null };
      if (o.coId !== next.coId || (o.unit ?? null) !== next.unit || (o.area ?? null) !== next.area || (o.kl ?? null) !== next.kl || (o.complexity ?? null) !== next.complexity)
        ops.push(prisma.questionOption.update({ where: { id: o.id }, data: next }));
      po.subParts.forEach((s, i) => {
        const label = String(s.label).trim();
        const old = o.subParts.find((x) => x.label === label);
        if (!old) ops.push(prisma.subPart.create({ data: { optionId: o.id, label, maxMarks: s.max, order: i } }));
        else if (old.maxMarks !== s.max || old.order !== i) ops.push(prisma.subPart.update({ where: { id: old.id }, data: { maxMarks: s.max, order: i } }));
      });
    }
  }
  if (ops.length) await prisma.$transaction(ops, { timeout: 60_000, maxWait: 15_000 });
  return null;
}

export type PatternSaveState = Msg & { problems?: string[] };

async function _savePattern(offeringId: string, type: string, pattern: Pattern): Promise<PatternSaveState> {
  const c = await ctx(offeringId, type);
  if ("error" in c) return { error: c.error };
  const exam = await ensureExam(offeringId, c.type);
  const err = await applyPattern(exam.id, offeringId, pattern);
  if (err) return { error: err };
  const cos = await prisma.cO.findMany({ where: { offeringId }, select: { code: true } });
  const problems = validatePattern(pattern, cos.map((x) => x.code)).map((p) => p.message);
  void prisma.auditLog.create({ data: { userId: c.r.user.id, action: "PATTERN_SAVED", entity: "Exam", entityId: exam.id, detail: { type: c.type, problems: problems.length } } }).catch(() => undefined);
  refresh(offeringId);
  return problems.length ? { ok: "Saved, but the pattern still needs fixing before marks can be entered.", problems } : { ok: "Pattern saved. You can enter marks now." };
}

async function _copyPattern(offeringId: string, toType: string, fromType: string): Promise<PatternSaveState> {
  const c = await ctx(offeringId, toType);
  if ("error" in c) return { error: c.error };
  if (!isExamType(fromType) || fromType === c.type) return { error: "Choose another exam to copy from." };
  const from = await findExam(offeringId, fromType);
  if (!from) return { error: "That exam has no pattern yet. Open it first." };
  const to = await ensureExam(offeringId, c.type);
  const err = await applyPattern(to.id, offeringId, toPattern(from));
  if (err) return { error: err };
  refresh(offeringId);
  return { ok: "Pattern copied." };
}

async function _setExamFlags(offeringId: string, type: string, flags: { conducted?: boolean; entryMode?: "QUESTION_WISE" | "TOTAL_ONLY" }): Promise<Msg> {
  const c = await ctx(offeringId, type);
  if ("error" in c) return { error: c.error };
  const exam = await ensureExam(offeringId, c.type);
  const data: Record<string, unknown> = {};
  if (typeof flags.conducted === "boolean") data.conducted = flags.conducted;
  if (flags.entryMode === "QUESTION_WISE" || flags.entryMode === "TOTAL_ONLY") data.entryMode = flags.entryMode;
  await prisma.exam.update({ where: { id: exam.id }, data });
  await prisma.auditLog.create({ data: { userId: c.r.user.id, action: "EXAM_FLAGS", entity: "Exam", entityId: exam.id, detail: data as any } });
  refresh(offeringId);
  return { ok: "Saved." };
}

export type MarkCell = { studentId: string; subPartId: string; value: number | null };

/** Autosave of typed marks. Every cell is checked again here. */
async function _saveMarks(offeringId: string, type: string, cells: MarkCell[]): Promise<Msg> {
  const c = await ctx(offeringId, type);
  if ("error" in c) return { error: c.error };
  if (cells.length === 0) return { ok: "Saved" };
  if (cells.length > 2000) return { error: "Too many cells at once." };
  const exam = await findExam(offeringId, c.type);
  if (!exam) return { error: "Open the exam first." };
  const max = new Map(gridColumns(exam).map((g) => [g.subPartId, g.max]));
  const students = new Set((await prisma.student.findMany({ where: { offeringId }, select: { id: true } })).map((s) => s.id));
  const ops: any[] = [];
  for (const cell of cells) {
    const m = max.get(cell.subPartId);
    if (m === undefined || !students.has(cell.studentId)) return { error: "A cell does not belong to this exam. Please reload the page." };
    if (cell.value !== null) {
      const bad = checkMark(cell.value, m);
      if (bad) return { error: bad };
    }
    ops.push(prisma.mark.upsert({
      where: { studentId_subPartId: { studentId: cell.studentId, subPartId: cell.subPartId } },
      create: { examId: exam.id, studentId: cell.studentId, subPartId: cell.subPartId, value: cell.value, updatedBy: c.r.user.id },
      update: { value: cell.value, updatedBy: c.r.user.id },
    }));
  }
  await prisma.$transaction(ops, { timeout: 60_000, maxWait: 15_000 });
  await prisma.auditLog.create({ data: { userId: c.r.user.id, action: "MARKS_SAVED", entity: "Exam", entityId: exam.id, detail: { cells: cells.length } } });
  return { ok: "Saved" };
}

async function _setAbsent(offeringId: string, type: string, studentId: string, absent: boolean): Promise<Msg> {
  const c = await ctx(offeringId, type);
  if ("error" in c) return { error: c.error };
  const exam = await findExam(offeringId, c.type);
  const st = await prisma.student.findFirst({ where: { id: studentId, offeringId }, select: { id: true } });
  if (!exam || !st) return { error: "Student or exam not found." };
  await prisma.examStudent.upsert({ where: { examId_studentId: { examId: exam.id, studentId } }, create: { examId: exam.id, studentId, absent }, update: { absent } });
  await prisma.auditLog.create({ data: { userId: c.r.user.id, action: absent ? "MARKED_ABSENT" : "UNMARKED_ABSENT", entity: "Exam", entityId: exam.id, detail: { studentId } } });
  return { ok: "Saved" };
}

/** TOTAL_ONLY exams: one total per student (0 to 100). */
async function _saveTotal(offeringId: string, type: string, studentId: string, total: number | null): Promise<Msg> {
  const c = await ctx(offeringId, type);
  if ("error" in c) return { error: c.error };
  if (total !== null && (!Number.isFinite(total) || total < 0 || total > 100)) return { error: "The total must be between 0 and 100." };
  const exam = await findExam(offeringId, c.type);
  const st = await prisma.student.findFirst({ where: { id: studentId, offeringId }, select: { id: true } });
  if (!exam || !st) return { error: "Student or exam not found." };
  await prisma.examStudent.upsert({ where: { examId_studentId: { examId: exam.id, studentId } }, create: { examId: exam.id, studentId, totalMarks: total }, update: { totalMarks: total } });
  return { ok: "Saved" };
}

export type MarksUploadState = ({ error?: string } & Partial<MarksPreview>) | undefined;

async function _parseMarksUpload(offeringId: string, type: string, _prev: MarksUploadState, form: FormData): Promise<MarksUploadState> {
  const c = await ctx(offeringId, type);
  if ("error" in c) return { error: c.error };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose the filled marks sheet (.xlsx or .csv) first." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "The file is larger than 5 MB." };
  const exam = await findExam(offeringId, c.type);
  if (!exam) return { error: "Open the exam first." };
  const students = await prisma.student.findMany({ where: { offeringId }, select: { regNo: true } });
  try {
    return await parseMarksFile(Buffer.from(await file.arrayBuffer()), file.name, students, gridColumns(exam));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "The file could not be read." };
  }
}

/** Saves the rows of a checked upload (spec 4.5d: only after the faculty confirms). */
async function _applyMarksUpload(offeringId: string, type: string, rows: { regNo: string; absent: boolean; cells: Record<string, number | null> }[]): Promise<Msg> {
  const c = await ctx(offeringId, type);
  if ("error" in c) return { error: c.error };
  const exam = await findExam(offeringId, c.type);
  if (!exam) return { error: "Open the exam first." };
  const cols = gridColumns(exam);
  const byKey = new Map(cols.map((g) => [g.key, g]));
  const students = await prisma.student.findMany({ where: { offeringId }, select: { id: true, regNo: true } });
  const sid = new Map(students.map((s) => [s.regNo.toUpperCase(), s.id]));
  const absentOps: { studentId: string; absent: boolean }[] = [];
  const ids: string[] = [], sids: string[] = [], spids: string[] = [], vals: (number | null)[] = [];
  for (const row of rows) {
    const studentId = sid.get(row.regNo.trim().toUpperCase());
    if (!studentId) return { error: `${row.regNo} is not in this course's student list.` };
    absentOps.push({ studentId, absent: row.absent });
    if (row.absent) continue;
    for (const [key, value] of Object.entries(row.cells)) {
      const g = byKey.get(key);
      if (!g) return { error: "The sheet does not match the pattern. Download the template again." };
      if (value !== null && checkMark(value, g.max)) return { error: `${row.regNo}: ${checkMark(value, g.max)}` };
      ids.push(randomUUID()); sids.push(studentId); spids.push(g.subPartId); vals.push(value);
    }
  }
  // One statement per 500 cells (a few round trips in all), not one per cell.
  for (let i = 0; i < ids.length; i += 500) {
    await prisma.$executeRaw`
      INSERT INTO "Mark" ("id","examId","studentId","subPartId","value","updatedBy","createdAt","updatedAt")
      SELECT x.id, ${exam.id}, x.sid, x.spid, x.v, ${c.r.user.id}, now(), now()
      FROM unnest(${ids.slice(i, i + 500)}::text[], ${sids.slice(i, i + 500)}::text[], ${spids.slice(i, i + 500)}::text[], ${vals.slice(i, i + 500)}::float8[]) AS x(id, sid, spid, v)
      ON CONFLICT ("studentId","subPartId") DO UPDATE SET "value" = EXCLUDED."value", "updatedBy" = EXCLUDED."updatedBy", "updatedAt" = now()`;
  }
  await prisma.$transaction(absentOps.map((a) => prisma.examStudent.upsert({ where: { examId_studentId: { examId: exam.id, studentId: a.studentId } }, create: { examId: exam.id, studentId: a.studentId, absent: a.absent }, update: { absent: a.absent } })), { timeout: 60_000, maxWait: 15_000 });
  await prisma.auditLog.create({ data: { userId: c.r.user.id, action: "MARKS_UPLOADED", entity: "Exam", entityId: exam.id, detail: { students: rows.length } } });
  refresh(offeringId);
  return { ok: `${rows.length} student${rows.length === 1 ? "" : "s"} loaded.` };
}

export type PaperUploadState = ({ error?: string } & Partial<PaperPreview>) | undefined;

/** Reads the question-paper table (.docx) and returns it for the pattern. Nothing is saved here. */
async function _parsePaperUpload(offeringId: string, type: string, _prev: PaperUploadState, form: FormData): Promise<PaperUploadState> {
  const c = await ctx(offeringId, type);
  if ("error" in c) return { error: c.error };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose the question paper (.docx) first." };
  if (!file.name.toLowerCase().endsWith(".docx")) return { error: "Please upload the Word file (.docx) of the question paper. PDF papers cannot be read yet." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "The file is larger than 5 MB." };
  try {
    return await parsePaper(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "The file could not be read." };
  }
}

export const savePattern = guard(_savePattern);
export const copyPattern = guard(_copyPattern);
export const setExamFlags = guard(_setExamFlags);
export const saveMarks = guard(_saveMarks);
export const setAbsent = guard(_setAbsent);
export const saveTotal = guard(_saveTotal);
export const parseMarksUpload = guard(_parseMarksUpload);
export const applyMarksUpload = guard(_applyMarksUpload);
export const parsePaperUpload = guard(_parsePaperUpload);
