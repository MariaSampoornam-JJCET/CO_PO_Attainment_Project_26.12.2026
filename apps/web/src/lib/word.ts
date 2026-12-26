import { AlignmentType, BorderStyle, Document, Header as DocHeader, ImageRun, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { LOGO } from "./logo";

/** Word documents for the learner meetings (the SL_FL circular and minutes layout). Plain data in, .docx bytes out. */
export type Person = { regNo: string; name: string };
export type Header = { dept: string; courseCode: string; courseName: string; yearSem: string; section: string; academicYear: string; semType: string; faculty: string; hod: string };

const FONT = "Times New Roman";

/** College letterhead at the top of every page of every generated file. */
const WIDTH = 480;
const letterhead = () => ({
  default: new DocHeader({
    children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new ImageRun({ type: "jpg", data: Buffer.from(LOGO.base64, "base64"), transformation: { width: WIDTH, height: Math.round((WIDTH * LOGO.height) / LOGO.width) }, altText: { title: "JJ College of Engineering and Technology", description: "College logo", name: "College logo" } })] })],
  }),
});
const run = (text: string, o: { bold?: boolean; size?: number; underline?: boolean } = {}) => new TextRun({ text, font: FONT, size: o.size ?? 24, bold: o.bold, underline: o.underline ? {} : undefined });
const para = (text: string, o: { bold?: boolean; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; after?: number; before?: number; size?: number; underline?: boolean; bullet?: boolean } = {}) =>
  new Paragraph({ children: [run(text, o)], alignment: o.align, spacing: { after: o.after ?? 120, before: o.before ?? 0 }, bullet: o.bullet ? { level: 0 } : undefined });
const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } as const;
const line = { style: BorderStyle.SINGLE, size: 4, color: "000000" } as const;

function cell(text: string, o: { bold?: boolean; w?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; shade?: boolean } = {}) {
  return new TableCell({
    width: o.w ? { size: o.w, type: WidthType.PERCENTAGE } : undefined,
    shading: o.shade ? { type: ShadingType.CLEAR, fill: "EDEDED", color: "auto" } : undefined,
    borders: { top: line, bottom: line, left: line, right: line },
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    children: [new Paragraph({ children: [run(text, { bold: o.bold, size: 22 })], alignment: o.align })],
  });
}
function grid(headers: string[], widths: number[], rows: string[][]) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, { bold: true, w: widths[i], align: AlignmentType.CENTER, shade: true })) }),
      ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t, { w: widths[i], align: i === 1 || i === 0 ? AlignmentType.CENTER : undefined })) })),
    ],
  });
}
/** Faculty on the left, HOD on the right (spec 4.10). */
function signatures(left: string, right: string) {
  const c = (t: string, a: (typeof AlignmentType)[keyof typeof AlignmentType]) => new TableCell({ borders: { top: none, bottom: none, left: none, right: none }, width: { size: 50, type: WidthType.PERCENTAGE }, children: [new Paragraph({ alignment: a, children: [run(t, { bold: true, size: 22 })] })] });
  return [para("", { before: 600 }), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: [c(left, AlignmentType.LEFT), c(right, AlignmentType.RIGHT)] })] })];
}
const title = (h: Header, sub?: string) => [
  para(h.dept.toUpperCase(), { bold: true, align: AlignmentType.CENTER, after: 60, size: 26 }),
  ...(sub ? [para(sub, { bold: true, align: AlignmentType.CENTER, after: 160, size: 26 })] : []),
];
const secTail = (h: Header) => `${h.yearSem.split("/")[0].trim()} Year - ${h.yearSem.split("/")[1]?.trim() ?? ""} Sem - ${h.section.split("-").pop()!.trim()} Section, academic year ${h.academicYear}(${h.semType})`;

export const fmtDate = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join(".") : iso);
export function fmtTime(t: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m) return t;
  const h = Number(m[1]);
  return `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, "0")}.${m[2]} ${h >= 12 ? "p.m" : "a.m"}`;
}

export type Meeting = { kind: "slow" | "fast"; examLabel: string; meetingNo: string; students: Person[]; circularDate: string; date: string; time: string; venue: string; chair: string; fastLimit: number };

/** Circular page followed by the Minutes page (spec: one document per meeting). */
export async function meetingDoc(h: Header, m: Meeting): Promise<Buffer> {
  const slow = m.kind === "slow";
  const who = slow ? "Slow Learners" : "Fast Learners";
  const rows = m.students.map((s, i) => [String(i + 1), s.regNo, s.name, ""]);
  const table = () => grid(["S.NO", "REG NUMBER", "NAME", "SIGNATURE"], [8, 24, 40, 28], rows);
  const agenda = slow
    ? [`Analysis of ${m.examLabel} Performance`, "Individual Feedback Session", "Discussion on Learning Challenges", "Remedial Measures and Support Plan"]
    : ["Performance Appreciation and Highlights", "Opportunities for Academic Enrichment", "Preparation Strategy for Upcoming Assessments", "Open Discussion and Feedback"];
  const minutes = slow
    ? ["Students identified as slow learners based on internal assessment scores were counseled.", "Specific academic difficulties were discussed with each student.", "The importance of consistent effort, regular attendance, and time management was emphasized.", "Students were encouraged to attend remedial classes and special coaching classes."]
    : ["Advanced assignments were assigned to fast-learning students.", "Students were motivated to participate in seminars, webinars, online courses, conferences and symposia.", "Students were encouraged to join NPTEL courses and Spoken Tutorials.", "Students were encouraged to take part in extra-curricular activities."];
  const roots = slow
    ? ["Lack of foundational understanding in core subjects.", "Irregular study habits and poor time management."]
    : ["The need to motivate students to excel academically and explore their interests."];
  const actions = slow
    ? [`Students who scored below ${m.fastLimit} marks in ${m.examLabel} were identified as slow learners.`, "Faculty mentors were assigned to each student for continuous academic monitoring.", "Parent communication was established to ensure support at home."]
    : [`Students who scored ${m.fastLimit} marks and above in ${m.examLabel} were identified as fast learners.`, "These students were counseled and motivated to perform better in co-curricular and extra-curricular activities."];

  const circular = [
    ...title(h),
    para(`${who.toUpperCase()} MEETING`, { bold: true, align: AlignmentType.CENTER, after: 60, size: 26 }),
    para("CIRCULAR", { bold: true, align: AlignmentType.CENTER, after: 60, size: 26, underline: true }),
    para(`Date: ${fmtDate(m.circularDate)}`, { align: AlignmentType.RIGHT }),
    para(`This is to notify that a ${who} meeting with respect to the ${h.courseCode}-${h.courseName}, ${m.examLabel} performance for the ${secTail(h)} will be conducted on ${fmtDate(m.date)} at ${fmtTime(m.time)} in ${m.venue}.`, { align: AlignmentType.JUSTIFIED }),
    para("Agenda:", { bold: true, after: 60 }),
    ...agenda.map((a) => para(a, { bullet: true, after: 40 })),
    para("The below mentioned students must attend the meeting without fail.", { before: 120 }),
    table(),
    ...signatures("Faculty", "HOD"),
  ];
  const mins = [
    ...title(h),
    para(`${who} Meeting – ${m.meetingNo}`, { bold: true, align: AlignmentType.CENTER, after: 60, size: 26 }),
    para("Minutes of the Meeting", { bold: true, align: AlignmentType.CENTER, after: 200, size: 26, underline: true }),
    para(`Venue  : ${m.venue}          Time : ${fmtTime(m.time)}`),
    para(`Date     : ${fmtDate(m.date)}`),
    para(`Chairperson : ${m.chair}`),
    para("In Attendance:", { bold: true, after: 40 }),
    para(`${h.yearSem.split("/")[0].trim()} year ${h.section} – ${who}`),
    para("Minutes of Meeting:", { bold: true, after: 40 }),
    ...minutes.map((t) => para(t, { bullet: true, after: 40 })),
    para("Root causes:", { bold: true, before: 80, after: 40 }),
    ...roots.map((t) => para(t, { bullet: true, after: 40 })),
    para("Action taken:", { bold: true, before: 80, after: 40 }),
    ...actions.map((t) => para(t, { bullet: true, after: 40 })),
    para("", { after: 80 }),
    table(),
    ...signatures("Faculty", "HOD"),
  ];
  const page = { margin: { top: 1000, bottom: 1000, left: 1200, right: 1200, header: 400 } };
  return Packer.toBuffer(new Document({ sections: [{ properties: { page }, headers: letterhead(), children: circular }, { properties: { page }, headers: letterhead(), children: mins }] }));
}

/** "Slow Learners Retest Marks" sheet (spec 4.10). */
export async function retestDoc(h: Header, examLabel: string, rows: (Person & { mark: string })[]): Promise<Buffer> {
  const page = { margin: { top: 1000, bottom: 1000, left: 1200, right: 1200, header: 400 } };
  return Packer.toBuffer(new Document({ sections: [{ properties: { page }, headers: letterhead(), children: [
    ...title(h),
    para(`Assessment Test - ${examLabel}`, { bold: true, align: AlignmentType.CENTER, after: 60, size: 26 }),
    para("Slow Learners Retest Marks", { bold: true, align: AlignmentType.CENTER, after: 200, size: 26, underline: true }),
    para(`${h.courseCode} - ${h.courseName} · ${secTail(h)}`, { align: AlignmentType.CENTER }),
    grid(["S.NO", "REG NUMBER", "NAME", "MARKS"], [8, 24, 48, 20], rows.map((r, i) => [String(i + 1), r.regNo, r.name, r.mark])),
    ...signatures("Faculty", "HOD"),
  ] }] }));
}

/** "Assignment - I - Marks" sheet. */
export async function assignmentMarksDoc(h: Header, no: string, rows: (Person & { mark: string })[], max: number): Promise<Buffer> {
  const page = { margin: { top: 1000, bottom: 1000, left: 1200, right: 1200, header: 400 } };
  return Packer.toBuffer(new Document({ sections: [{ properties: { page }, headers: letterhead(), children: [
    ...title(h),
    para(`Assignment - ${no} - Marks`, { bold: true, align: AlignmentType.CENTER, after: 60, size: 26, underline: true }),
    para(`${h.courseCode} - ${h.courseName} · ${secTail(h)} · Maximum marks ${max}`, { align: AlignmentType.CENTER, after: 200 }),
    grid(["S.NO", "REG NUMBER", "NAME", "MARKS"], [8, 24, 48, 20], rows.map((r, i) => [String(i + 1), r.regNo, r.name, r.mark])),
    ...signatures("Course Handling Faculty", "HOD"),
  ] }] }));
}
