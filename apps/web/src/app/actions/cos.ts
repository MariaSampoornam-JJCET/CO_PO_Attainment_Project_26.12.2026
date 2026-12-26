"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@copo/db";
import { MAX_UPLOAD_BYTES, parseCoFile, type CoPreview } from "@copo/excel";
import { editableOffering, matrixColumns } from "@/lib/offering";
import { suggestMapping as askClaude, type MappingSuggestion } from "@/lib/mapping-ai";

export type CoSaveState = { error?: string; ok?: string } | undefined;
export type CoUploadState = ({ error?: string } & Partial<CoPreview>) | undefined;

export type CoInput = { id?: string; code: string; text: string; kLevel: string; map: Record<string, number | null> };

/** Reads an uploaded CO sheet and returns it for the grid. Nothing is saved until the faculty presses Save. */
export async function parseCoUpload(offeringId: string, _prev: CoUploadState, form: FormData): Promise<CoUploadState> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose the CO sheet (.xlsx or .csv) first." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "The file is larger than 5 MB." };
  const course = await prisma.course.findUnique({ where: { id: r.offering.courseId } });
  const cols = await matrixColumns(course!.regulationId, course!.departmentId);
  try {
    return await parseCoFile(Buffer.from(await file.arrayBuffer()), file.name, cols.map((c) => c.code));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "The file could not be read." };
  }
}

export async function saveCos(offeringId: string, input: CoInput[]): Promise<CoSaveState> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  if (input.length === 0) return { error: "Add at least one CO." };

  const codes = new Set<string>();
  for (const c of input) {
    const code = c.code.trim().toUpperCase();
    if (!/^CO\d+$/.test(code)) return { error: `"${c.code}" is not a valid CO code. Use CO1, CO2 and so on.` };
    if (codes.has(code)) return { error: `${code} is used twice. Each CO needs its own code.` };
    codes.add(code);
    if (!c.text.trim()) return { error: `${code} has no text. Please type the course outcome.` };
  }

  const course = await prisma.course.findUnique({ where: { id: r.offering.courseId } });
  const cols = await matrixColumns(course!.regulationId, course!.departmentId);
  const colByCode = new Map(cols.map((c) => [c.code, c.id]));
  for (const c of input) for (const [po, lv] of Object.entries(c.map)) {
    if (!colByCode.has(po)) return { error: `${po} is not a PO or PSO of this course.` };
    if (lv !== null && ![1, 2, 3].includes(lv)) return { error: `${c.code} / ${po}: the mapping must be 1, 2, 3 or -.` };
  }

  const existing = await prisma.cO.findMany({ where: { offeringId }, select: { id: true } });
  const keepIds = new Set(input.filter((c) => c.id).map((c) => c.id!));
  for (const id of keepIds) if (!existing.some((e) => e.id === id)) return { error: "A CO in this page no longer exists. Please reload the page." };
  const removed = existing.filter((e) => !keepIds.has(e.id)).map((e) => e.id);

  if (removed.length) {
    const used = await prisma.questionOption.count({ where: { coId: { in: removed } } }) + (await prisma.surveyEntry.count({ where: { coId: { in: removed } } }));
    if (used > 0) return { error: "A CO you removed is already used by a question or survey item. Remove it from there first." };
  }

  await prisma.$transaction(async (tx) => {
    if (removed.length) await tx.cO.deleteMany({ where: { id: { in: removed } } });
    // Two phases so codes can be swapped without hitting the unique (offering, code) rule.
    for (const c of input.filter((c) => c.id)) await tx.cO.update({ where: { id: c.id }, data: { code: `~${c.id}` } });
    const ids: string[] = [];
    for (const [i, c] of input.entries()) {
      const data = { code: c.code.trim().toUpperCase(), text: c.text.trim(), kLevel: c.kLevel.trim() || null, order: i };
      if (c.id) { await tx.cO.update({ where: { id: c.id }, data }); ids.push(c.id); }
      else ids.push((await tx.cO.create({ data: { offeringId, ...data } })).id);
    }
    await tx.cOPOMap.deleteMany({ where: { coId: { in: ids } } });
    const maps = input.flatMap((c, i) =>
      Object.entries(c.map).filter(([, lv]) => lv !== null).map(([po, lv]) => ({ coId: ids[i], poId: colByCode.get(po)!, level: lv })),
    );
    if (maps.length) await tx.cOPOMap.createMany({ data: maps });
  });
  await prisma.auditLog.create({ data: { userId: r.user.id, action: "COS_SAVED", entity: "CourseOffering", entityId: offeringId, detail: { count: input.length } } });
  revalidatePath(`/courses/${offeringId}`, "layout");
  return { ok: "COs and the CO-PO matrix saved." };
}

export type SuggestState = { error?: string; mappings?: MappingSuggestion[] };

/** Drafts the CO-PO mapping from the CO texts. Nothing is saved: the faculty reviews it in the grid first. */
export async function suggestCoMapping(offeringId: string, cos: { code: string; text: string; kLevel: string }[]): Promise<SuggestState> {
  const r = await editableOffering(offeringId);
  if (!r.ok) return { error: r.error };
  const filled = cos.filter((c) => c.text.trim());
  if (filled.length === 0) return { error: "Type at least one course outcome first." };
  if (filled.length < cos.length) return { error: "Every CO needs its text before the AI can suggest a mapping." };
  if (cos.length > 15) return { error: "Too many COs for one suggestion." };

  const since = new Date(Date.now() - 60 * 60 * 1000);
  const recent = await prisma.auditLog.count({ where: { userId: r.user.id, action: "AI_MAPPING_SUGGESTED", createdAt: { gte: since } } });
  if (recent >= 20) return { error: "You have used the suggestion many times this hour. Please try again later." };

  const course = await prisma.course.findUnique({ where: { id: r.offering.courseId } });
  const cols = await prisma.pO.findMany({
    where: { regulationId: course!.regulationId, OR: [{ departmentId: null }, { departmentId: course!.departmentId }] },
    orderBy: { order: "asc" },
    select: { code: true, title: true, text: true },
  });
  const res = await askClaude({ code: course!.code, name: course!.name }, cos.map((c) => ({ code: c.code.trim().toUpperCase(), text: c.text.trim(), kLevel: c.kLevel })), cols);
  if (!res.ok) return { error: res.error };
  await prisma.auditLog.create({ data: { userId: r.user.id, action: "AI_MAPPING_SUGGESTED", entity: "CourseOffering", entityId: offeringId, detail: { cos: cos.length, mapped: res.mappings.length } } });
  return { mappings: res.mappings };
}
