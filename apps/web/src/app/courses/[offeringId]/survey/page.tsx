import Link from "next/link";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { prisma } from "@copo/db";
import { questionPct, type SurveyCounts } from "@copo/engine";
import { loadOffering } from "@/lib/offering";
import { SurveyPanel } from "./SurveyPanel";

export default async function SurveyPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  const { canEdit } = await loadOffering(offeringId);
  const [cos, entries, link, responses, students] = await Promise.all([
    prisma.cO.findMany({ where: { offeringId }, orderBy: { order: "asc" }, select: { id: true, code: true, text: true } }),
    prisma.surveyEntry.findMany({ where: { offeringId } }),
    prisma.surveyLink.findUnique({ where: { offeringId } }),
    prisma.surveyResponse.findMany({ where: { offeringId }, select: { studentId: true, ratings: true } }),
    prisma.student.findMany({ where: { offeringId }, orderBy: { regNo: "asc" }, select: { id: true, regNo: true, name: true } }),
  ]);
  if (cos.length === 0) return <section className="card"><p className="text-sm">Add the COs first in <Link className="text-indigo-700 underline" href={`/courses/${offeringId}/cos`}>step 2</Link>.</p></section>;

  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? (h.get("host")?.startsWith("localhost") ? "http" : "https");
  const url = link ? `${proto}://${h.get("host")}/s/${link.token}` : null;
  const qr = url ? await QRCode.toDataURL(url, { margin: 1, width: 192 }) : null;

  const online = new Map<string, SurveyCounts>();
  for (const r of responses) for (const [id, v] of Object.entries((r.ratings ?? {}) as Record<string, number>)) {
    const c = online.get(id) ?? { n5: 0, n4: 0, n3: 0, n2: 0, n1: 0 };
    if ([1, 2, 3, 4, 5].includes(v)) (c as any)[`n${v}`]++;
    online.set(id, c);
  }
  const answered = new Set(responses.map((r) => r.studentId));
  const rows = entries.filter((e) => e.text.trim() !== "").map((e) => {
    const c: SurveyCounts = e.source === "ONLINE" ? online.get(e.id) ?? { n5: 0, n4: 0, n3: 0, n2: 0, n1: 0 } : { n5: e.cVeryHigh, n4: e.cHigh, n3: e.cAverage, n2: e.cBelowAverage, n1: e.cLow };
    return { id: e.id, coId: e.coId, slot: e.slot, text: e.text, source: e.source, counts: c, pct: questionPct(c) };
  });

  return (
    <SurveyPanel
      offeringId={offeringId} canEdit={canEdit} cos={cos}
      entries={entries.map((e) => ({ coId: e.coId, slot: e.slot, text: e.text }))}
      mode={entries[0]?.source ?? "ONLINE"}
      link={link ? { status: link.status, closesAt: link.closesAt?.toISOString() ?? null, accessCode: link.accessCode ?? "" } : null}
      url={url} qr={qr} rows={rows}
      responded={answered.size} total={students.length}
      missing={students.filter((s) => !answered.has(s.id)).map((s) => `${s.regNo} · ${s.name}`)}
    />
  );
}
