/** The college's "Course File Contents" checklist (21 sections), fixed for all computing departments. */
export type Facts = {
  studentCount: number; cosDone: boolean; seeDone: boolean; surveyDone: boolean;
  exams: Record<"IAT1" | "IAT2" | "MODEL", boolean>; // has marks
  mentor: Record<"IAT1" | "IAT2" | "MODEL", boolean>; // action plan saved
  assignments: Record<1 | 2, boolean>; flipped: boolean; flippedMarks: boolean; project: boolean; projectMarks: boolean; cbsMarks: boolean; cbsMcq: boolean; openHours: boolean;
};
/** APP = the app makes it (link, and ticked by itself when the data exists); HAND = a signed, handwritten or uploaded paper the faculty ticks; LATER = planned. */
export type Item = { id: string; label: string; type: "APP" | "HAND" | "LATER"; href?: string; auto?: (f: Facts) => boolean };
export type Section = { no: number; title: string; note?: string; items: Item[] };

const L = (t: string) => `learners?tab=${t}`;
const examSec = (no: number, title: string, ex: "IAT1" | "IAT2" | "MODEL"): Section => ({
  no, title, items: [
    { id: `${ex}-qp`, label: "Question paper (QP)", type: "APP", href: `internal?exam=${ex}`, auto: (f) => f.exams[ex] },
    { id: `${ex}-scheme`, label: "Evaluation scheme (handwritten)", type: "HAND" },
    { id: `${ex}-key`, label: "Ideal solution key (handwritten)", type: "HAND" },
    { id: `${ex}-ra`, label: "Result analysis (RA)", type: "APP", href: L(ex), auto: (f) => f.exams[ex] },
    { id: `${ex}-scripts`, label: "Sample answer scripts with remarks", type: "HAND" },
  ],
});
const slfl = (ex: "IAT1" | "IAT2", tag: string, n: 1 | 2): Item[] => [
  { id: `${ex}-sl-list`, label: `SL - ${tag}: list`, type: "APP", href: L(ex), auto: (f) => f.exams[ex] },
  { id: `${ex}-sl-circ`, label: `SL - ${tag}: circular and meeting minutes`, type: "APP", href: L(ex), auto: (f) => f.exams[ex] },
  { id: `${ex}-sl-assign`, label: `SL - ${tag}: assignments, QP and assignment marks`, type: "APP", href: L("ASSIGN"), auto: (f) => f.assignments[n] },
  { id: `${ex}-sl-samples`, label: `SL - ${tag}: sample papers`, type: "HAND" },
  { id: `${ex}-sl-mentor`, label: `SL - ${tag}: slow learners mentoring records`, type: "APP", href: L("ACTION"), auto: (f) => f.mentor[ex] },
  { id: `${ex}-sl-parents`, label: `SL - ${tag}: parents meeting proof`, type: "HAND" },
  { id: `${ex}-fl-list`, label: `FL - ${tag}: list, circular and minutes`, type: "APP", href: L(ex), auto: (f) => f.exams[ex] },
  { id: `${ex}-fl-assign`, label: `FL - ${tag}: assignments, QP, assignment marks`, type: "APP", href: L("ASSIGN"), auto: (f) => f.assignments[n] },
  { id: `${ex}-fl-samples`, label: `FL - ${tag}: sample papers`, type: "HAND" },
];

export const CHECKLIST: Section[] = [
  { no: 1, title: "Institute Academic Calendar", note: "Verified copy with signature and date. Uploaded once by the HOD for every course (shared).", items: [{ id: "cal-inst", label: "Verified, signed copy with date", type: "HAND" }] },
  { no: 2, title: "Department Academic Calendar", note: "Checked and signed copy with date. Shared by the HOD.", items: [{ id: "cal-dept", label: "Checked, signed copy with date", type: "HAND" }] },
  { no: 3, title: "Student Name List", items: [{ id: "students", label: "Register number and name list", type: "APP", href: "setup", auto: (f) => f.studentCount > 0 }] },
  { no: 4, title: "Faculty Details", items: [{ id: "faculty", label: "Faculty details page", type: "HAND" }] },
  { no: 5, title: "Faculty Timetable", note: "Full workload for the semester, W.E.F. date, course name highlighted.", items: [{ id: "timetable", label: "Timetable", type: "HAND" }] },
  { no: 6, title: "Syllabus Description", items: [{ id: "syl-copy", label: "Complete syllabus, signed and sealed by HOD", type: "HAND" }, { id: "syl-map", label: "CO-PO mapping", type: "APP", href: "cos", auto: (f) => f.cosDone }] },
  { no: 7, title: "Course Handout", items: [{ id: "handout", label: "Handout with prerequisites and a lesson plan with dates", type: "LATER" }] },
  { no: 8, title: "Lecture Materials", items: [{ id: "notes", label: "5 units of handwritten notes (signed)", type: "HAND" }, { id: "impq", label: "Important questions", type: "HAND" }, { id: "qbank", label: "University question bank", type: "HAND" }] },
  examSec(9, "Assessment Test - 1 (AT-1)", "IAT1"),
  examSec(10, "Assessment Test - 2 (AT-2)", "IAT2"),
  examSec(11, "Model Exam", "MODEL"),
  { no: 12, title: "University Result Analysis", items: [
    { id: "uni-qp", label: "University question paper", type: "HAND" },
    { id: "uni-marks", label: "End term university marks", type: "APP", href: "university", auto: (f) => f.seeDone },
    { id: "uni-feedback", label: "Question paper feedback", type: "HAND" },
    { id: "uni-ra", label: "Result analysis with charts", type: "APP", href: L("UNI"), auto: (f) => f.seeDone },
    { id: "uni-sheet", label: "Copy of university result sheet", type: "HAND" },
  ] },
  { no: 13, title: "Methods Adopted", note: "Slow learner and fast learner analysis, remedial classes, impact analysis.", items: [
    { id: "flow", label: "Flowchart of methodology", type: "HAND" },
    ...slfl("IAT1", "AT-1", 1), ...slfl("IAT2", "AT-2", 2),
    { id: "model-sl", label: "SL - Model: list", type: "APP", href: L("MODEL"), auto: (f) => f.exams.MODEL },
    { id: "model-remedial", label: "SL - Model: remedial classes schedule and attendance (log book copy)", type: "HAND" },
    { id: "model-fl", label: "FL: list and co-curricular certificates", type: "APP", href: L("MODEL"), auto: (f) => f.exams.MODEL },
    { id: "overall", label: "Overall marks (AT-1, AT-2, Model against University)", type: "APP", href: L("OVERALL"), auto: (f) => f.exams.IAT2 || f.exams.MODEL },
    { id: "ra-charts", label: "RA and charts (slow and fast learners)", type: "APP", href: L("SUMMARY"), auto: (f) => f.exams.IAT2 || f.exams.MODEL },
    { id: "impact", label: "Impact analysis (AT-1, AT-2, Model against University)", type: "LATER" },
  ] },
  { no: 14, title: "Innovative Teaching Methods", items: [
    { id: "flipped-rep", label: "Flipped classroom reports and MCQs (sessions 1 to 5)", type: "APP", href: "file?tab=FLIPPED", auto: (f) => f.flipped },
    { id: "flipped-marks", label: "Flipped classroom marks", type: "APP", href: "file?tab=FLIPPED", auto: (f) => f.flippedMarks },
    { id: "pbl-details", label: "Project based learning: batches, titles, schedules and progress reports", type: "APP", href: "file?tab=PROJECT", auto: (f) => f.project },
    { id: "pbl-marks", label: "Review marks and consolidated marks", type: "APP", href: "file?tab=PROJECT", auto: (f) => f.projectMarks },
    { id: "pbl-samples", label: "Sample projects and abstracts", type: "APP", href: "file?tab=PROJECT", auto: (f) => f.project },
  ] },
  { no: 15, title: "Class Committee Meeting Minutes", items: [{ id: "cc-circ", label: "Circulars", type: "HAND" }, { id: "cc-members", label: "Member list", type: "HAND" }, { id: "cc-min", label: "Meeting minutes", type: "HAND" }] },
  { no: 16, title: "Open Hours", items: [{ id: "oh-rep", label: "Reports", type: "APP", href: "file?tab=OPEN", auto: (f) => f.openHours }, { id: "oh-att", label: "Attendance", type: "APP", href: "file?tab=OPEN", auto: (f) => f.openHours }, { id: "oh-mat", label: "Materials", type: "HAND" }] },
  { no: 17, title: "Content Beyond the Syllabus", items: [
    { id: "cbs-rep", label: "Report, attendance, PPTs, materials and justification documents", type: "HAND" },
    { id: "cbs-mcq", label: "MCQs", type: "APP", href: "file?tab=CBS", auto: (f) => f.cbsMcq },
    { id: "cbs-marks", label: "Marks", type: "APP", href: "file?tab=CBS", auto: (f) => f.cbsMarks },
  ] },
  { no: 18, title: "CO-PO Mapping", items: [{ id: "copo-xl", label: "Excel copy of the mapping and attainment", type: "APP", href: "export", auto: (f) => f.cosDone }, { id: "copo-impact", label: "Impact analysis of CO-PO attainment", type: "LATER" }] },
  { no: 19, title: "Overall Result Analysis", items: [{ id: "ora", label: "Comparison of AT-1, AT-2, Model and University results, with charts and summary", type: "APP", href: L("SUMMARY"), auto: (f) => f.exams.IAT2 || f.exams.MODEL }] },
  { no: 20, title: "Student and Course Handling Faculty Feedback", note: "Handwritten.", items: [{ id: "fb-student", label: "Feedback from the students", type: "HAND" }, { id: "fb-faculty", label: "Feedback from the faculty", type: "HAND" }, { id: "fb-letter", label: "Letter from faculty to HOD", type: "HAND" }] },
  { no: 21, title: "Course Exit Survey", note: "The same survey as the course end survey (public link).", items: [{ id: "exit", label: "Collected from all registered students, in the standard format", type: "APP", href: "survey", auto: (f) => f.surveyDone }] },
];

export const allItems = CHECKLIST.flatMap((s) => s.items);
