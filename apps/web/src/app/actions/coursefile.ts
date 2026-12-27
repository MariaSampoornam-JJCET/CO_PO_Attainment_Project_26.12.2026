"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { editableOffering } from "@/lib/offering";
import { suggestFlipped, type FlippedResult } from "@/lib/flipped-ai";
import { cleanVisit } from "@/lib/openhour";
import { ACTIVITY_MAX, KINDS, type ActivityKind, type Kind } from "@/lib/coursefile";

type Msg = { error?: string; ok?: string };
const fail = (e: unknown): Msg => {
  if (typeof (e as { digest?: unknown })?.digest === "string" && /^NEXT_/.test((e as { digest: string }).digest)) throw e;
  console.error(e);
  return { error: "The connection to the database was interrupted. Nothing was lost. Please try again in a moment." };
};
const refresh = (id: string) => { revalidatePath(`/courses/${id}`, "layout"); };

/** Saves one course file document (checklist ticks, mentoring records, flipped sessions, project batches ...). */
export async function saveEntry(offeringId: string, kind: Kind, key: string, data: unknown): Promise<Msg> {
  try {
    const r = await editableOffering(offeringId);
    if (!r.ok) return { error: r.error };
    if (!KINDS.includes(kind) || !key || key.length > 40) return { error: "Unknown course file section." };
    const json = JSON.stringify(data ?? {});
    if (json.length > 200_000) return { error: "That is too much text for one section. Please shorten it." };
    await prisma.courseFileEntry.upsert({ where: { offeringId_kind_key: { offeringId, kind, key } }, create: { offeringId, kind, key, data: data as object }, update: { data: data as object } });
    refresh(offeringId);
    return { ok: "Saved." };
  } catch (e) { return fail(e); }
}

/** Marks of a course file activity. "AB" or "A" marks the student absent; blank clears. */
export async function saveActivityMarks(offeringId: string, kind: ActivityKind, slot: number, entries: { studentId: string; value: string }[]): Promise<Msg> {
  try {
    const r = await editableOffering(offeringId);
    if (!r.ok) return { error: r.error };
    const max = ACTIVITY_MAX[kind];
    if (!max || !Number.isInteger(slot) || slot < 1 || slot > 5) return { error: "Unknown activity." };
    const ids = new Set((await prisma.student.findMany({ where: { offeringId }, select: { id: true } })).map((s) => s.id));
    const ops = [];
    for (const e of entries) {
      if (!ids.has(e.studentId)) return { error: "A student in the list is not part of this course. Reload the page." };
      const t = e.value.trim();
      if (t === "") { ops.push(prisma.activityMark.deleteMany({ where: { studentId: e.studentId, kind, slot } })); continue; }
      if (/^a(b)?$/i.test(t)) { ops.push(prisma.activityMark.upsert({ where: { studentId_kind_slot: { studentId: e.studentId, kind, slot } }, create: { studentId: e.studentId, kind, slot, value: null, absent: true }, update: { value: null, absent: true } })); continue; }
      const v = Number(t);
      if (!Number.isFinite(v) || v < 0 || v > max) return { error: `A mark must be between 0 and ${max}, or AB for absent.` };
      ops.push(prisma.activityMark.upsert({ where: { studentId_kind_slot: { studentId: e.studentId, kind, slot } }, create: { studentId: e.studentId, kind, slot, value: v, absent: false }, update: { value: v, absent: false } }));
    }
    await prisma.$transaction(ops, { timeout: 60_000, maxWait: 15_000 });
    refresh(offeringId);
    return { ok: "Marks saved." };
  } catch (e) { return fail(e); }
}

/** AI draft of a flipped class session. Nothing is saved: the faculty checks the text and saves it. */
export async function suggestFlippedSession(offeringId: string, topic: string, kLevel: string, note: string): Promise<FlippedResult> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { ok: false, error: r.error! };
  if (!topic.trim()) return { ok: false, error: "Enter the topic of the session first." };
  const o = await prisma.courseOffering.findUniqueOrThrow({ where: { id: offeringId }, select: { course: { select: { code: true, name: true } } } });
  return suggestFlipped({ course: `${o.course.code} ${o.course.name}`, topic: topic.trim().slice(0, 300), kLevel: kLevel.trim().slice(0, 100), note: note.trim().slice(0, 500) });
}

/** Adds an open hour visit, or changes the one with this id. */
export async function saveVisit(offeringId: string, id: string, data: unknown): Promise<Msg> {
  try {
    const r = await editableOffering(offeringId);
    if (!r.ok) return { error: r.error };
    const ids = new Set((await prisma.student.findMany({ where: { offeringId }, select: { id: true } })).map((s) => s.id));
    const c = cleanVisit(data, ids);
    if ("error" in c) return { error: c.error };
    return saveEntry(offeringId, "OPENHOUR", id || crypto.randomUUID(), c.visit);
  } catch (e) { return fail(e); }
}

export async function removeVisit(offeringId: string, id: string): Promise<Msg> {
  try {
    const r = await editableOffering(offeringId);
    if (!r.ok) return { error: r.error };
    await prisma.courseFileEntry.deleteMany({ where: { offeringId, kind: "OPENHOUR", key: id } });
    refresh(offeringId);
    return { ok: "Visit removed." };
  } catch (e) { return fail(e); }
}
