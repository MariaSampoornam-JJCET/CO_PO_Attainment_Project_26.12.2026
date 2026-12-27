import { AlignmentType, BorderStyle, Document, Header as DocHeader, ImageRun, Packer, PageOrientation, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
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
    children: text.split("\n").map((t) => new Paragraph({ children: [run(t, { bold: o.bold, size: 22 })], alignment: o.align })),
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

const PAGE = { margin: { top: 1000, bottom: 1000, left: 1200, right: 1200, header: 400 } };
const save = (children: (Paragraph | Table)[], extraSections: (Paragraph | Table)[][] = []) =>
  Packer.toBuffer(new Document({ sections: [children, ...extraSections].map((c) => ({ properties: { page: PAGE }, headers: letterhead(), children: c })) }));

/** Any list as a boxed table: heading lines, an optional info line, the table and the signature block. */
export async function tableDoc(h: Header, o: { heading: string; sub?: string; info?: string; headers: string[]; widths: number[]; rows: string[][]; left?: string; right?: string }): Promise<Buffer> {
  return save([
    ...title(h),
    para(o.heading, { bold: true, align: AlignmentType.CENTER, after: 60, size: 26, underline: true }),
    ...(o.sub ? [para(o.sub, { bold: true, align: AlignmentType.CENTER, after: 60 })] : []),
    para(o.info ?? `${h.courseCode} - ${h.courseName} · ${secTail(h)}`, { align: AlignmentType.CENTER, after: 200 }),
    grid(o.headers, o.widths, o.rows),
    ...signatures(o.left ?? "Faculty", o.right ?? "HOD"),
  ]);
}

/** Open hours semester report, landscape: the visits, the attendance and a short summary. */
export async function openHourDoc(h: Header, o: { visits: string[][]; attendance: string[][]; summary: string; topics: string[][] }): Promise<Buffer> {
  const head = (t: string) => para(t, { bold: true, before: 240, after: 120 });
  return Packer.toBuffer(new Document({ sections: [{ properties: { page: { ...PAGE, size: { orientation: PageOrientation.LANDSCAPE } } }, headers: letterhead(), children: [
    ...title(h),
    para("OPEN HOURS - SEMESTER REPORT", { bold: true, align: AlignmentType.CENTER, after: 60, size: 26, underline: true }),
    para(`${h.courseCode} - ${h.courseName} · ${secTail(h)} · Faculty: ${h.faculty}`, { align: AlignmentType.CENTER, after: 200 }),
    grid(["S.No", "Date and time", "Register No.", "Student name", "Topic", "Doubt raised", "Clarification given", "Student signature"], [5, 10, 11, 13, 11, 18, 22, 10], o.visits),
    head("Attendance"),
    grid(["S.No", "Register No.", "Student name", "Visits", "Dates"], [6, 18, 28, 8, 40], o.attendance),
    head("Summary"),
    para(o.summary),
    grid(["S.No", "Topic asked about", "Visits"], [8, 72, 20], o.topics),
    ...signatures("Faculty", "HOD"),
  ] }] }));
}

/** Slow learners' record (mentoring): problem faced, guidance, action taken, signature. Same table as the department's record. */
export async function mentoringDoc(h: Header, o: { examLabel: string; designation: string; facultyName: string; batch: string; rows: (Person & { problem: string; guidance: string; action: string })[] }): Promise<Buffer> {
  const info = (a: string, b: string, c: string, d: string) => new TableRow({ children: [cell(a, { bold: true, w: 20 }), cell(b, { w: 30 }), cell(c, { bold: true, w: 22 }), cell(d, { w: 28 })] });
  return save([
    para(`SLOW LEARNERS' RECORDS / ${o.examLabel.toUpperCase()}`, { bold: true, align: AlignmentType.CENTER, after: 160, size: 26 }),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
      info("Programme/Dept", h.dept.replace(/^department of /i, "").toUpperCase(), "Academic Year", h.academicYear),
      info("Faculty Name", o.facultyName, "Batch (Year of Admission)", o.batch),
      info("Designation", o.designation.toUpperCase(), "Year/Semester", `${h.yearSem} - ${h.section.split("-").pop()!.trim()}`),
    ] }),
    para("", { after: 120 }),
    grid(["S.No.", "Register No.", "Name of Student", "Problem Faced by Students", "Brief of Guidance / Advice given to the student", "Action Taken", "Signature of Students"], [6, 14, 17, 17, 22, 12, 12],
      o.rows.map((r, i) => [String(i + 1), r.regNo, r.name, r.problem, r.guidance, r.action, ""])),
    ...signatures("Faculty In-charge", "HOD/" + (h.hod.split("/")[1] ?? "")),
  ]);
}

/** The parent's acknowledgement letter for the parents meeting, one page per student (the department's letter format). */
export async function parentsLetterDoc(h: Header, o: { facultyName: string; designation: string; deptName: string; year: string; batchYears: string; students: Person[]; meetingDate: string }): Promise<Buffer> {
  const page = (s: Person) => [
    para("From", { after: 60 }),
    para("----------------------------", { after: 0 }), para("P/O. " + s.name, { after: 0 }),
    para(`${o.year} Yr ${h.dept.replace(/^department of /i, "").split(" ").map((w) => w[0]).join("")}, (${o.batchYears})`, { after: 0 }),
    para("J. J. College of Engineering and Technology,", { after: 0 }), para("Trichy-620009.", { after: 160 }),
    para("To,", { after: 60 }),
    para(`${o.facultyName},`, { after: 0 }), para(`${o.designation},`, { after: 0 }), para(`${h.dept},`, { after: 0 }),
    para("J. J. College of Engineering and Technology,", { after: 0 }), para("Trichy-620009.", { after: 240 }),
    para("Sub: Attending Parents Meeting – Reg", { after: 240 }),
    para("Madam,", { after: 200 }),
    para(`My ward ${s.name} (${s.regNo}) studying ${o.year} Yr in J. J. College of Engineering and Technology. I attended your parents meeting on ${o.meetingDate || "_____________"} at your college. From this meeting we came to know about my ward's performance as well as scores of examinations. In future I will also support your effort to get more marks. Thanking you for inviting me to attend the meeting.`, { align: AlignmentType.JUSTIFIED, after: 600 }),
    para("Yours Sincerely", { align: AlignmentType.RIGHT, after: 360 }),
    para("Place:", { after: 120 }), para("Date:", { after: 0 }),
  ];
  const all = o.students.map(page);
  return save(all[0] ?? [para("No students.")], all.slice(1));
}

/** Report on Flipped Classroom: the department's two-column report table, one per session. */
export async function flippedReportDoc(h: Header, o: { sessions: { no: number; topic: string; date: string; students: string; materials: string; activities: string; kLevel: string; views: string; remarks: string }[]; faculty: string }): Promise<Buffer> {
  const sec = (s: (typeof o.sessions)[number]) => {
    const r = (a: string, b: string) => new TableRow({ children: [cell(a, { bold: true, w: 30 }), cell(b, { w: 70 })] });
    return [
      para("Report on Flipped Classroom", { bold: true, align: AlignmentType.CENTER, after: 160, size: 26, underline: true }),
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
        r("Department / Programme", `${h.dept.replace(/^department of /i, "")}`),
        r("Subject Name / Code / Date", `${h.courseName} / ${h.courseCode} / ${fmtDate(s.date)}`),
        r("Session", `Flipped Classroom - ${s.no}`),
        r("No. of Students", s.students), r("Materials Provided", s.materials),
        r("Name of Faculty / Designation", o.faculty), r("Topic(s)", s.topic), r("Remarks about the session", s.remarks),
        r("Activities Performed", s.activities), r("Knowledge Level Delivered", s.kLevel), r("Any Other Views", s.views),
      ] }),
      ...signatures("Faculty", "HoD/" + (h.hod.split("/")[1] ?? "")),
    ];
  };
  const all = o.sessions.map(sec);
  return save(all[0] ?? [para("No flipped class sessions have been entered.")], all.slice(1));
}

/** MCQ sheet with answer key, for flipped class quizzes and content beyond the syllabus. */
export async function mcqDoc(h: Header, o: { heading: string; topic: string; questions: { q: string; options: string[]; answer: number }[] }): Promise<Buffer> {
  const L = ["A", "B", "C", "D"];
  return save([
    ...title(h),
    para(o.heading, { bold: true, align: AlignmentType.CENTER, after: 60, size: 26 }),
    para(o.topic, { bold: true, align: AlignmentType.CENTER, after: 200 }),
    ...o.questions.flatMap((q, i) => [para(`${i + 1}. ${q.q}`, { bold: true, after: 40 }), ...q.options.map((t, k) => para(`${L[k]}) ${t}`, { after: 20 }))]),
    para("Answer Key:", { bold: true, before: 200, after: 60 }),
    ...o.questions.map((q, i) => para(`${i + 1}. ${L[q.answer] ?? "-"}`, { after: 20 })),
  ]);
}
