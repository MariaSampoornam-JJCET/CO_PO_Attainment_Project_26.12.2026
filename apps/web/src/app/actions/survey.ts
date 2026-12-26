"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { editableOffering } from "@/lib/offering";

type Msg = { error?: string; ok?: string };
const refresh = (id: string) => revalidatePath(`/courses/${id}`, "layout");

function guard<A extends unknown[], R extends { error?: string } | undefined>(fn: (...a: A) => Promise<R>) {
  return async (...a: A): Promise<R> => {
    try { return await fn(...a); } catch (e) {
      if (typeof (e as { digest?: unknown })?.digest === "string" && /^NEXT_/.test((e as { digest: string }).digest)) throw e;
      console.error(e);
      return { error: "The connection to the database was interrupted. Nothing was lost. Please try again in a moment." } as R;
    }
  };
}

/** Two questions per CO (the principal's rule). Empty text is allowed while drafting. */
async function _saveSurveyQuestions(offeringId: string, mode: "ONLINE" | "MANUAL", questions: { coId: string; slot: 1 | 2; text: string }[]): Promise<Msg> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const cos = await prisma.cO.findMany({ where: { offeringId }, select: { id: true } });
  const ok = new Set(cos.map((c) => c.id));
  if (questions.some((q) => !ok.has(q.coId) || ![1, 2].includes(q.slot))) return { error: "A question belongs to a CO that is not in this course. Reload the page." };
  if (questions.some((q) => q.text.length > 300)) return { error: "A question is longer than 300 characters. Please shorten it." };
  // Changing the questions after answers came in would mix old answers with new wording.
  const existing = await prisma.surveyEntry.findMany({ where: { offeringId } });
  const changed = existing.some((e) => { const q = questions.find((x) => x.coId === e.coId && x.slot === e.slot); return q && q.text.trim() !== e.text.trim() && e.text.trim() !== ""; });
  if (changed && (await prisma.surveyResponse.count({ where: { offeringId } })) > 0)
    return { error: "Students have already answered. The question wording cannot be changed now, otherwise the answers would not match the questions." };

  await prisma.$transaction(
    questions.map((q) => prisma.surveyEntry.upsert({
      where: { offeringId_coId_slot: { offeringId, coId: q.coId, slot: q.slot } },
      create: { offeringId, coId: q.coId, slot: q.slot, text: q.text.trim(), source: mode },
      update: { text: q.text.trim(), source: mode },
    })),
    { timeout: 60_000, maxWait: 15_000 },
  );
  refresh(offeringId);
  return { ok: "Questions saved." };
}

async function _setSurveyLink(offeringId: string, status: "DRAFT" | "OPEN" | "CLOSED", closesAtIso: string | null): Promise<Msg> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  let closesAt: Date | null = null;
  if (closesAtIso) {
    closesAt = new Date(closesAtIso);
    if (Number.isNaN(closesAt.getTime())) return { error: "The closing date is not valid." };
    if (status === "OPEN" && closesAt.getTime() <= Date.now()) return { error: "The closing time is already past. Choose a later date and time." };
  }
  if (status === "OPEN") {
    const filled = await prisma.surveyEntry.count({ where: { offeringId, text: { not: "" } } });
    if (filled === 0) return { error: "Write the survey questions first." };
  }
  const token = randomBytes(16).toString("hex"); // 128 bits, used only on first creation
  await prisma.surveyLink.upsert({
    where: { offeringId },
    create: { offeringId, token, status, closesAt, opensAt: status === "OPEN" ? new Date() : null },
    update: { status, closesAt, ...(status === "OPEN" ? { opensAt: new Date() } : {}) },
  });
  refresh(offeringId);
  return { ok: status === "OPEN" ? "The survey link is open." : status === "CLOSED" ? "The survey is closed." : "Saved." };
}

async function _saveManualCounts(offeringId: string, counts: { entryId: string; n5: number; n4: number; n3: number; n2: number; n1: number }[]): Promise<Msg> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const entries = await prisma.surveyEntry.findMany({ where: { offeringId, source: "MANUAL" }, select: { id: true } });
  const ok = new Set(entries.map((e) => e.id));
  for (const c of counts) {
    if (!ok.has(c.entryId)) return { error: "Switch the answers to \"typed counts\" first, and save the questions." };
    if (![c.n5, c.n4, c.n3, c.n2, c.n1].every((n) => Number.isInteger(n) && n >= 0 && n <= 5000)) return { error: "Counts must be whole numbers, 0 or more." };
  }
  await prisma.$transaction(counts.map((c) => prisma.surveyEntry.update({ where: { id: c.entryId }, data: { cVeryHigh: c.n5, cHigh: c.n4, cAverage: c.n3, cBelowAverage: c.n2, cLow: c.n1 } })), { timeout: 60_000, maxWait: 15_000 });
  refresh(offeringId);
  return { ok: "Counts saved." };
}

/** Optional class code the students must type; empty removes it. */
async function _setSurveyCode(offeringId: string, code: string): Promise<Msg> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const c = code.trim();
  if (c.length > 30) return { error: "The class code is longer than 30 characters." };
  const link = await prisma.surveyLink.findUnique({ where: { offeringId }, select: { id: true } });
  if (!link) return { error: "Create the survey link first." };
  await prisma.surveyLink.update({ where: { offeringId }, data: { accessCode: c || null } });
  refresh(offeringId);
  return { ok: c ? "Class code saved. Give it to the students with the link." : "Class code removed." };
}

export type SubmitState = { error?: string; done?: boolean } | undefined;

/** Public. No login: the link token and the student's register number are the check. One answer per student. */
async function _submitSurvey(token: string, _prev: SubmitState, form: FormData): Promise<SubmitState> {
  const link = await prisma.surveyLink.findUnique({ where: { token }, include: { offering: { select: { id: true } } } });
  if (!link) return { error: "This survey link is not valid." };
  const now = new Date();
  if (link.status !== "OPEN" || (link.closesAt && link.closesAt <= now) || (link.opensAt && link.opensAt > now)) return { error: "This survey is closed." };

  if (link.accessCode && String(form.get("code") ?? "").trim().toLowerCase() !== link.accessCode.toLowerCase()) return { error: "The class code is not correct. Ask your faculty for the code." };
  const regNo = String(form.get("regNo") ?? "").trim();
  if (!regNo) return { error: "Please enter your register number." };
  const [student, entries] = await Promise.all([
    prisma.student.findFirst({ where: { offeringId: link.offeringId, regNo: { equals: regNo, mode: "insensitive" } }, select: { id: true } }),
    prisma.surveyEntry.findMany({ where: { offeringId: link.offeringId, source: "ONLINE", text: { not: "" } }, select: { id: true } }),
  ]);
  if (!student) return { error: "This register number is not in the class list of this course. Check the number, and check that you opened the survey link given for your own class." };
  const ratings: Record<string, number> = {};
  for (const e of entries) {
    const v = Number(form.get(`q_${e.id}`));
    if (![1, 2, 3, 4, 5].includes(v)) return { error: "Please answer every question." };
    ratings[e.id] = v;
  }
  try {
    await prisma.surveyResponse.create({ data: { id: randomUUID(), offeringId: link.offeringId, studentId: student.id, ratings } });
  } catch (e: any) {
    if (e?.code === "P2002") return { error: "You have already submitted this survey. Thank you." };
    throw e;
  }
  return { done: true };
}

export const saveSurveyQuestions = guard(_saveSurveyQuestions);
export const setSurveyLink = guard(_setSurveyLink);
export const setSurveyCode = guard(_setSurveyCode);
export const saveManualCounts = guard(_saveManualCounts);
export const submitSurvey = guard(_submitSurvey);
