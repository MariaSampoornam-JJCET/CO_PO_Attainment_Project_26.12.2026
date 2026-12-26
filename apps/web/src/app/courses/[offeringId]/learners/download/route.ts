import { prisma } from "@copo/db";
import { assignmentMarksDoc, meetingDoc, mentoringDoc, parentsLetterDoc, retestDoc } from "@/lib/word";
import { getEntry, suggestMentoring, type MentorRow } from "@/lib/coursefile";
import { loadOffering } from "@/lib/offering";
import { fmtDate } from "@/lib/word";
import { ASSIGNMENT_MAX, assignmentAudience, docHeader, EXAM_LABEL, EXAM_TYPES, learnerData, meetingList } from "@/lib/learners";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const ROMAN = ["", "I", "II", "III"];

/** Word documents of the learner analysis: circular + minutes, retest marks, assignment marks. Read-only, so the HOD can download too. */
export async function GET(req: Request, { params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  await loadOffering(offeringId); // access check: owner or the department's HOD
  const q = new URL(req.url).searchParams;
  const btn = q.get("btn") ?? "";
  const exam = q.get("exam") ?? "";
  const d = await learnerData(offeringId);
  const h = docHeader(d);
  const send = (buf: Buffer, name: string) => new Response(new Uint8Array(buf), { headers: { "Content-Type": DOCX, "Content-Disposition": `attachment; filename="${d.off.course.code}-${name}.docx"` } });
  const bad = (m: string) => new Response(m, { status: 400 });
  const text = (k: string, max = 120) => (q.get(k) ?? "").trim().slice(0, max);

  if (btn === "meeting-slow" || btn === "meeting-fast") {
    if (!EXAM_TYPES.includes(exam as (typeof EXAM_TYPES)[number]) || !d.exams[exam]) return bad("This exam has no data yet.");
    const kind = btn === "meeting-slow" ? "slow" : "fast";
    const today = new Date().toISOString().slice(0, 10);
    const date = text("date") || today;
    const buf = await meetingDoc(h, {
      kind, examLabel: exam === "MODEL" ? "Model Exam" : `Assessment Test - ${ROMAN[EXAM_TYPES.indexOf(exam as (typeof EXAM_TYPES)[number]) + 1]}`,
      meetingNo: ROMAN[EXAM_TYPES.indexOf(exam as (typeof EXAM_TYPES)[number]) + 1], students: meetingList(d, exam, kind),
      circularDate: text("circ") || today, date, time: text("time") || "13:00", venue: text("venue") || "Classroom", chair: text("chair") || d.off.owner.name, fastLimit: d.t.learner.fast,
    });
    return send(buf, `${kind}-learners-meeting-${EXAM_LABEL[exam]}`);
  }
  if (btn === "retest") {
    if (!d.exams[exam]) return bad("This exam has no data yet.");
    const rows = meetingList(d, exam, "slow").map((s) => ({ regNo: s.regNo, name: s.name, mark: s.row.retest === null ? "" : String(Math.round(((s.row.retest / 100) * d.exams[exam].maxMarks) * 10) / 10) }));
    return send(await retestDoc(h, EXAM_LABEL[exam], rows), `slow-learners-retest-marks-${EXAM_LABEL[exam]}`);
  }
  if (btn === "assignment-1" || btn === "assignment-2") {
    const no = btn === "assignment-1" ? 1 : 2;
    const aud = assignmentAudience(d, no);
    const marks = await prisma.assignmentMark.findMany({ where: { number: no, student: { offeringId } }, select: { studentId: true, value: true } });
    const m = new Map(marks.map((x) => [x.studentId, x.value]));
    const rows = aud.students.map((s) => ({ regNo: s.regNo, name: s.name, mark: m.has(s.studentId) ? String(m.get(s.studentId)) : "" }));
    return send(await assignmentMarksDoc(h, ROMAN[no], rows, ASSIGNMENT_MAX), `assignment-${ROMAN[no]}-marks`);
  }
  if (btn === "mentoring" || btn === "parents") {
    if (!d.exams[exam]) return bad("This exam has no data yet.");
    const list = meetingList(d, exam, "slow");
    const examLabel = exam === "MODEL" ? "MODEL EXAM" : `ASSESSMENT TEST - ${ROMAN[EXAM_TYPES.indexOf(exam as (typeof EXAM_TYPES)[number]) + 1]}`;
    const owner = d.off.owner;
    const y = h.yearSem.split("/")[0].trim();
    const start = Number(h.academicYear.slice(0, 4)) - ({ I: 0, II: 1, III: 2, IV: 3 } as Record<string, number>)[y.toUpperCase()];
    const batchYears = d.off.batch && /\d{4}-\d{4}/.test(d.off.batch) ? d.off.batch : Number.isFinite(start) ? `${start}-${start + 4}` : "";
    if (btn === "mentoring") {
      const saved = (await getEntry<Record<string, MentorRow>>(offeringId, "MENTOR", exam)) ?? {};
      const rows = list.map((s) => ({ regNo: s.regNo, name: s.name, ...(saved[s.studentId] ?? suggestMentoring(s.row.original, s.arrears)) }));
      const admit = batchYears;
      return send(await mentoringDoc(h, { examLabel, designation: owner.designation, facultyName: owner.name, batch: admit, rows }), `slow-learners-mentoring-record-${EXAM_LABEL[exam]}`);
    }
    return send(await parentsLetterDoc(h, { facultyName: owner.name, designation: owner.designation, deptName: h.dept, year: y, batchYears: Number.isFinite(start) ? `${start}-${start + 4}` : "", students: list.map((s) => ({ regNo: s.regNo, name: s.name })), meetingDate: fmtDate(text("date")) }), `parents-meeting-letters-${EXAM_LABEL[exam]}`);
  }
  return bad("Unknown document.");
}
