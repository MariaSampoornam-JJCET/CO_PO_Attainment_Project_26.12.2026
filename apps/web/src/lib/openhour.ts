/** Open hours: one record per visit of one or more students with a doubt. Course file checklist section 16. */
export type Visit = { date: string; time: string; studentIds: string[]; topic: string; doubt: string; clarification: string; material: string };
type Student = { id: string; regNo: string; name: string };

export function cleanVisit(raw: unknown, classIds: Set<string>): { visit: Visit } | { error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const text = (v: unknown, max = 600) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const date = text(r.date, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Enter the date of the visit." };
  const studentIds = [...new Set(Array.isArray(r.studentIds) ? (r.studentIds as string[]) : [])].filter((id) => classIds.has(id));
  if (!studentIds.length) return { error: "Tick at least one student." };
  const visit: Visit = { date, time: text(r.time, 5), studentIds, topic: text(r.topic, 200), doubt: text(r.doubt), clarification: text(r.clarification), material: text(r.material, 300) };
  if (!visit.topic || !visit.doubt || !visit.clarification) return { error: "Enter the topic, the doubt and how it was cleared." };
  return { visit };
}

/** The semester report: rows (one per student per visit), attendance by student and the topics asked about most. */
export function openHourReport(visits: Visit[], students: Student[]) {
  const byId = new Map(students.map((s) => [s.id, s]));
  const ordered = [...visits].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const rows = ordered.flatMap((v) =>
    v.studentIds.flatMap((id) => { const s = byId.get(id); return s ? [{ ...v, regNo: s.regNo, name: s.name }] : []; }).sort((a, b) => a.regNo.localeCompare(b.regNo)));
  const seen = new Map<string, { regNo: string; name: string; dates: string[] }>();
  for (const r of rows) {
    const a = seen.get(r.regNo) ?? { regNo: r.regNo, name: r.name, dates: [] };
    a.dates.push(r.date);
    seen.set(r.regNo, a);
  }
  const topics = new Map<string, { topic: string; count: number }>();
  for (const v of ordered) {
    const k = v.topic.toLowerCase();
    topics.set(k, { topic: topics.get(k)?.topic ?? v.topic, count: (topics.get(k)?.count ?? 0) + 1 });
  }
  return { rows, attendance: [...seen.values()].sort((a, b) => a.regNo.localeCompare(b.regNo)), visits: ordered.length, topics: [...topics.values()].sort((a, b) => b.count - a.count).slice(0, 10) };
}
