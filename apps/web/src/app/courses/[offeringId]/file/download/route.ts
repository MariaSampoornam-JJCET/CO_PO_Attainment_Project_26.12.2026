import { prisma } from "@copo/db";
import { loadOffering } from "@/lib/offering";
import { docHeader, learnerData } from "@/lib/learners";
import { fmtDate, fmtTime, flippedReportDoc, mcqDoc, openHourDoc, tableDoc } from "@/lib/word";
import { openHourReport, type Visit } from "@/lib/openhour";
import { getActivityMarks, getEntries, getEntry, type ActivityKind } from "@/lib/coursefile";
import type { Session } from "../Flipped";
import type { ProjectData } from "../Project";
import type { Mcq } from "@/lib/mcq";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const ROMAN = ["", "I", "II", "III", "IV", "V"];

/** Word documents of the course file records. Read-only, so the department HOD can download too. */
export async function GET(req: Request, { params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  await loadOffering(offeringId);
  const q = new URL(req.url).searchParams;
  const btn = q.get("btn") ?? "";
  const d = await learnerData(offeringId);
  const h = docHeader(d);
  const code = d.off.course.code;
  const send = (buf: Buffer, name: string) => new Response(new Uint8Array(buf), { headers: { "Content-Type": DOCX, "Content-Disposition": `attachment; filename="${code}-${name}.docx"` } });
  const bad = (m: string) => new Response(m, { status: 400 });
  const students = d.students.map((s) => ({ id: s.id, regNo: s.regNo, name: s.name }));
  const cell = (m: { value: number | null; absent: boolean } | undefined) => (!m ? "" : m.absent ? "AB" : m.value === null ? "" : String(m.value));
  const sum = (ms: ({ value: number | null; absent: boolean } | undefined)[]) => { const n = ms.filter((m) => m && !m.absent && m.value !== null).map((m) => m!.value as number); return n.length ? String(Math.round(n.reduce((a, b) => a + b, 0) * 10) / 10) : ""; };
  const avg = (ms: ({ value: number | null; absent: boolean } | undefined)[]) => { const n = ms.filter((m) => m && !m.absent && m.value !== null).map((m) => m!.value as number); return n.length ? String(Math.round(n.reduce((a, b) => a + b, 0) / n.length)) : ""; };
  const evalDoc = async (kind: ActivityKind, slot: number, heading: string, sub: string, max: number, name: string) => {
    const m = (await getActivityMarks(offeringId, kind))[slot] ?? {};
    return send(await tableDoc(h, { heading, sub, info: `${h.courseCode} - ${h.courseName} · Total marks ${max}`, headers: ["S.NO", "REG NO", "NAME OF THE STUDENTS", `MARKS (Total ${max})`], widths: [8, 24, 48, 20], rows: students.map((s, i) => [String(i + 1), s.regNo, s.name, cell(m[s.id])]) }), name);
  };

  if (btn === "openhour") {
    const rep = openHourReport(Object.values(await getEntries<Visit>(offeringId, "OPENHOUR")), students);
    if (!rep.rows.length) return bad("No open hour visit has been entered yet.");
    return send(await openHourDoc(h, {
      visits: rep.rows.map((x, i) => [String(i + 1), [fmtDate(x.date), x.time ? fmtTime(x.time) : ""].filter(Boolean).join("\n"), x.regNo, x.name, x.topic, x.doubt, x.material ? `${x.clarification}\nMaterial: ${x.material}` : x.clarification, ""]),
      attendance: rep.attendance.map((a, i) => [String(i + 1), a.regNo, a.name, String(a.dates.length), a.dates.map(fmtDate).join(", ")]),
      summary: `Visits recorded: ${rep.visits}. Students who came: ${rep.attendance.length} of ${students.length}.`,
      topics: rep.topics.map((t, i) => [String(i + 1), t.topic, String(t.count)]),
    }), "open-hours-semester-report");
  }
  if (btn.startsWith("flipped")) {
    const sessions = (await getEntry<Session[]>(offeringId, "FLIPPED", "main")) ?? [];
    const n = Number(q.get("s")) || 1;
    if (btn === "flipped-report") {
      const list = sessions.map((s, i) => ({ no: i + 1, ...s })).filter((s) => s.topic);
      if (!list.length) return bad("No flipped class session has been entered yet.");
      return send(await flippedReportDoc(h, { faculty: `${d.off.owner.name}, ${d.off.owner.designation}`, sessions: list }), "flipped-class-reports");
    }
    if (btn === "flipped-mcq") {
      const s = sessions[n - 1];
      if (!s?.mcqs?.length) return bad("This session has no MCQs yet.");
      return send(await mcqDoc(h, { heading: `Flipped Classroom-${n} MCQ`, topic: `Topic: ${s.topic}`, questions: s.mcqs }), `flipped-class-${n}-mcq`);
    }
    if (btn === "flipped-eval") return evalDoc("FLIPPED", n, "Evaluation Record of Flipped Class", `Flipped Class Session - ${n}`, 10, `flipped-class-${n}-evaluation`);
    if (btn === "flipped-total") {
      const m = await getActivityMarks(offeringId, "FLIPPED");
      const cols = [1, 2, 3, 4, 5];
      return send(await tableDoc(h, { heading: "Evaluation Record of Flipped Class", sub: "Consolidated marks", info: `${h.courseCode} - ${h.courseName} · Each session out of 10, total out of 50`, headers: ["S.NO", "REG NO", "NAME", ...cols.map((c) => `S${c} (10)`), "TOTAL (50)"], widths: [6, 18, 28, 8, 8, 8, 8, 8, 10], rows: students.map((s, i) => [String(i + 1), s.regNo, s.name, ...cols.map((c) => cell(m[c]?.[s.id])), sum(cols.map((c) => m[c]?.[s.id]))]) }), "flipped-class-consolidated-marks");
    }
  }
  if (btn.startsWith("project")) {
    const p = (await getEntry<ProjectData>(offeringId, "PROJECT", "main")) ?? { batches: {}, byStudent: {}, reviewers: [] };
    const batchOf = (id: string) => p.byStudent[id] ?? "";
    const title = (id: string) => p.batches[batchOf(id)]?.title ?? "";
    if (btn === "project-list") {
      const weeks = ["Week 1", "Week 2", "Week 3", "Week 4"];
      return send(await tableDoc(h, { heading: "LIST OF STUDENTS AND THE ALLOTTED TOPICS", info: `${h.courseCode} - ${h.courseName} · Faculty: ${d.off.owner.name}`, headers: ["S.No.", "Register No.", "Student Name", "Batch", "Title of the Project", "Progress of the Project"], widths: [6, 16, 20, 8, 24, 26],
        rows: students.map((s, i) => [String(i + 1), s.regNo, s.name, batchOf(s.id), title(s.id), (p.batches[batchOf(s.id)]?.progress ?? []).map((t, k) => (t ? `${weeks[k]}: ${t}` : "")).filter(Boolean).join("\n")]) }), "project-batches-and-progress");
    }
    if (btn === "project-review" || btn === "project-total") {
      const m = await getActivityMarks(offeringId, "PROJECT");
      if (btn === "project-review") {
        const r = Math.min(3, Math.max(1, Number(q.get("r")) || 1));
        return send(await tableDoc(h, { heading: "MARKS DETAILS FOR PROJECT BASED LEARNING", info: `${h.courseCode} - ${h.courseName} · Review ${ROMAN[r]} · Reviewer: ${p.reviewers[r - 1] || d.off.owner.name} · Total marks 20`, headers: ["S.No.", "Register No.", "Student Name", "Batch", "Title of the Project", `Review ${ROMAN[r]} marks`], widths: [6, 16, 22, 8, 32, 16],
          rows: students.map((s, i) => [String(i + 1), s.regNo, s.name, batchOf(s.id), title(s.id), cell(m[r]?.[s.id])]) }), `project-review-${r}-marks`);
      }
      return send(await tableDoc(h, { heading: "MARKS DETAILS FOR PROJECT BASED LEARNING", sub: "Consolidated marks", info: `${h.courseCode} - ${h.courseName} · Average of the three reviews, rounded, out of 20`, headers: ["S.No.", "Register No.", "Student Name", "Batch", "Title of the Project", "Review I", "Review II", "Review III", "Average"], widths: [5, 14, 18, 6, 24, 8, 9, 9, 9],
        rows: students.map((s, i) => [String(i + 1), s.regNo, s.name, batchOf(s.id), title(s.id), cell(m[1]?.[s.id]), cell(m[2]?.[s.id]), cell(m[3]?.[s.id]), avg([m[1]?.[s.id], m[2]?.[s.id], m[3]?.[s.id]])]) }), "project-consolidated-marks");
    }
    if (btn === "project-abstracts") {
      const keys = Object.keys(p.batches).filter((k) => p.batches[k].title).sort((a, b) => Number(a) - Number(b));
      if (!keys.length) return bad("No project title has been entered yet.");
      const rows = keys.flatMap((k) => [[`Batch ${k}`, p.batches[k].title, ""], ...students.filter((s) => batchOf(s.id) === k).map((s) => ["", s.regNo, s.name]), ["Abstract", p.batches[k].abstract || "-", ""]]);
      return send(await tableDoc(h, { heading: "A SAMPLE ABSTRACT AND MODULES OF THE PROJECTS", headers: ["Batch / item", "Title / Register No.", "Student name"], widths: [18, 52, 30], rows }), "project-abstracts");
    }
  }
  if (btn === "cbs-mcq" || btn === "cbs-eval") {
    const c = (await getEntry<{ topic?: string; mcqs?: Mcq[] }>(offeringId, "CBS", "main")) ?? {};
    if (btn === "cbs-mcq") {
      if (!c.mcqs?.length) return bad("No MCQs have been entered yet.");
      return send(await mcqDoc(h, { heading: "CONTENT BEYOND THE SYLLABUS", topic: `${c.topic || "Topic"} – MCQs`, questions: c.mcqs }), "content-beyond-syllabus-mcq");
    }
    return evalDoc("CBS", 1, "Evaluation Record of Content Beyond the Syllabus", `CBS - MCQ${c.topic ? ` (${c.topic})` : ""}`, 10, "content-beyond-syllabus-evaluation");
  }
  return bad("Unknown document.");
}
