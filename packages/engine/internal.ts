import { levelFromPct, type Level } from "./levels";
import type { Thresholds } from "./settings";

/** One sub-part of a question option: the smallest unit that carries marks and a CO. */
export type Item = { id: string; max: number };
/** A question option. Part A questions have one option; Part B questions have (a) and (b), each with its own CO. */
export type Option = { key: string; co: string; items: Item[] };
export type Question = { id: string; options: Option[] };

export type ExamStudent = {
  studentId: string;
  absent: boolean;
  /** itemId -> marks. A missing or null cell is blank. */
  marks: Record<string, number | null | undefined>;
};
export type ExamInput = {
  id: string;
  conducted: boolean;
  /** Total-only exams are not used for CO attainment (spec 4.5b). */
  entryMode: "QUESTION_WISE" | "TOTAL_ONLY";
  questions: Question[];
  students: ExamStudent[];
};

export type Issue = { studentId: string; examId: string; questionId: string; kind: "BOTH_OPTIONS" | "NO_OPTION" };

export type CoInternal = {
  co: string;
  eligible: number;
  above: number;
  classPct: number | null;
  level: Level | null; // null = "No data"
};
export type InternalResult = {
  perCo: Record<string, CoInternal>;
  /** Students used in the class (not absent everywhere, and with some marks). */
  includedStudents: string[];
  excludedStudents: string[];
  issues: Issue[];
  /** studentId -> coCode -> percentage, for exam result tables and later analysis. */
  studentPct: Record<string, Record<string, number>>;
};

const hasMark = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * Picks the option a student attempted (spec 4.5c).
 * Faculty often type 0 in the option the student did not answer, so a zero never counts as "answered" when the
 * other option has marks above 0. Both options with marks above 0 is a real conflict.
 */
export function chooseOption(q: Question, marks: ExamStudent["marks"]): { option: Option; issue?: Issue["kind"] } {
  if (q.options.length === 1) return { option: q.options[0] };
  const entered = (o: Option) => o.items.some((i) => hasMark(marks[i.id]));
  const positive = (o: Option) => o.items.some((i) => (marks[i.id] ?? 0) > 0);
  const pos = q.options.filter(positive);
  if (pos.length === 1) return { option: pos[0] };
  if (pos.length > 1) return { option: pos[0], issue: "BOTH_OPTIONS" };
  const typed = q.options.filter(entered); // only zeros so far
  if (typed.length === 1) return { option: typed[0] };
  if (typed.length > 1) return { option: q.options[0] }; // 0 in both: scored nothing, count it on option (a)
  return { option: q.options[0], issue: "NO_OPTION" };
}

/**
 * Class-level CO attainment from question-wise exams (spec 5.1).
 * Used for the internal exams, and, on its own, for the R2025 end-semester exam (spec 5.3a).
 */
export function internalAttainment(exams: ExamInput[], coCodes: string[], t: Pick<Thresholds, "studentCoPct" | "levels">): InternalResult {
  const used = exams.filter((e) => e.conducted && e.entryMode === "QUESTION_WISE");
  const issues: Issue[] = [];
  // studentId -> co -> {max, got}
  const acc = new Map<string, Map<string, { max: number; got: number }>>();
  const participated = new Set<string>();
  const everyone = new Set<string>();

  for (const exam of used) {
    for (const st of exam.students) {
      everyone.add(st.studentId);
      if (st.absent) continue; // absent in this exam: use the other exams
      const hasAny = Object.values(st.marks).some(hasMark);
      if (!hasAny) continue; // nothing entered for this exam: it is not used for this student
      participated.add(st.studentId);
      const perCo = acc.get(st.studentId) ?? new Map();
      acc.set(st.studentId, perCo);
      for (const q of exam.questions) {
        const { option, issue } = chooseOption(q, st.marks);
        if (issue) issues.push({ studentId: st.studentId, examId: exam.id, questionId: q.id, kind: issue });
        const cell = perCo.get(option.co) ?? { max: 0, got: 0 };
        for (const item of option.items) {
          cell.max += item.max;
          const v = st.marks[item.id];
          cell.got += hasMark(v) ? v : 0; // blank counts as 0 in an attempted question
        }
        perCo.set(option.co, cell);
      }
    }
  }

  const studentPct: InternalResult["studentPct"] = {};
  for (const [sid, perCo] of acc) {
    studentPct[sid] = {};
    for (const [co, c] of perCo) if (c.max > 0) studentPct[sid][co] = (c.got / c.max) * 100;
  }

  const perCo: Record<string, CoInternal> = {};
  for (const co of coCodes) {
    let eligible = 0;
    let above = 0;
    for (const sid of Object.keys(studentPct)) {
      const p = studentPct[sid][co];
      if (p === undefined) continue; // max = 0: not counted for this CO
      eligible++;
      if (p >= t.studentCoPct) above++;
    }
    const classPct = eligible > 0 ? (above / eligible) * 100 : null;
    perCo[co] = { co, eligible, above, classPct, level: classPct === null ? null : levelFromPct(classPct, t.levels) };
  }

  return {
    perCo,
    includedStudents: [...participated],
    excludedStudents: [...everyone].filter((s) => !participated.has(s)),
    issues,
    studentPct,
  };
}
