import { describe, expect, it } from "vitest";
import {
  DEFAULT_THRESHOLDS, levelFromPct, internalAttainment, chooseOption, coSurvey, questionPct, seeByGradeCriteria, seeByGradeAverage,
  directAttainment, poAttainment, coTarget, coAttained, type ExamInput, type GradeRule, type Question,
} from "./index";

const T = DEFAULT_THRESHOLDS;
const near = (a: number | null, b: number, tol = 0.0005) => { expect(a).not.toBeNull(); expect(Math.abs((a as number) - b)).toBeLessThanOrEqual(tol); };

describe("1. level thresholds", () => {
  it.each([[60, 3], [59.9, 2], [50, 2], [49.9, 1], [45, 1], [44.9, 0]])("%s -> %s", (pct, lvl) => expect(levelFromPct(pct, T.levels)).toBe(lvl));
  it("uses edited limits", () => expect(levelFromPct(55, { l3: 55, l2: 40, l1: 30 })).toBe(3));
});

// A tiny exam: one Part A item (CO1, 10 marks) and one either/or question: (a) CO2 12 marks, (b) CO3 12 marks.
const q: Question[] = [
  { id: "A1", options: [{ key: "-", co: "CO1", items: [{ id: "a1", max: 10 }] }] },
  { id: "B21", options: [
    { key: "a", co: "CO2", items: [{ id: "21a1", max: 4 }, { id: "21a2", max: 8 }] },
    { key: "b", co: "CO3", items: [{ id: "21b1", max: 12 }] },
  ] },
];
const exam = (students: ExamInput["students"], extra: Partial<ExamInput> = {}): ExamInput => ({ id: "E1", conducted: true, entryMode: "QUESTION_WISE", questions: q, students, ...extra });

describe("2-3. either/or option rule and per-student CO maximum", () => {
  it("students who choose different options have different max per CO", () => {
    const r = internalAttainment([exam([
      { studentId: "s1", absent: false, marks: { a1: 8, "21a1": 4, "21a2": 6 } },
      { studentId: "s2", absent: false, marks: { a1: 8, "21b1": 10 } },
    ])], ["CO1", "CO2", "CO3"], T);
    expect(Object.keys(r.studentPct.s1).sort()).toEqual(["CO1", "CO2"]);
    expect(Object.keys(r.studentPct.s2).sort()).toEqual(["CO1", "CO3"]);
    expect(r.perCo.CO2.eligible).toBe(1);
    expect(r.perCo.CO3.eligible).toBe(1);
    expect(r.studentPct.s1.CO2).toBeCloseTo((10 / 12) * 100);
  });
  it("both options filled -> issue, neither -> option (a) with 0", () => {
    expect(chooseOption(q[1], { "21a1": 1, "21b1": 2 }).issue).toBe("BOTH_OPTIONS"); // marks above 0 in both
    const none = chooseOption(q[1], { a1: 5 });
    expect(none.issue).toBe("NO_OPTION");
    expect(none.option.key).toBe("a");
    const r = internalAttainment([exam([{ studentId: "s1", absent: false, marks: { a1: 5 } }])], ["CO2"], T);
    expect(r.studentPct.s1.CO2).toBe(0); // option (a) counted with 0
    expect(r.issues).toHaveLength(1);
  });
  it("an explicit 0 is an answer only when it is the only entry", () => {
    expect(chooseOption(q[1], { "21b1": 0 }).option.key).toBe("b");
    expect(chooseOption(q[1], { "21a1": 0, "21a2": 0, "21b1": 0 })).toEqual({ option: q[1].options[0] }); // 0 in both: no error
  });
  it("zeros typed in the option that was not answered are not a conflict", () => {
    expect(chooseOption(q[1], { "21a1": 0, "21a2": 0, "21b1": 7 })).toEqual({ option: q[1].options[1] });
    expect(chooseOption(q[1], { "21a1": 3, "21a2": 0, "21b1": 0 })).toEqual({ option: q[1].options[0] });
  });
});

describe("4. absent handling", () => {
  const e1 = exam([{ studentId: "s1", absent: true, marks: {} }, { studentId: "s2", absent: false, marks: { a1: 6, "21a1": 4, "21a2": 8 } }]);
  const e2 = { ...exam([{ studentId: "s1", absent: false, marks: { a1: 9, "21a1": 4, "21a2": 8 } }, { studentId: "s2", absent: true, marks: {} }]), id: "E2" };
  it("absent in every exam is excluded", () => {
    const r = internalAttainment([exam([{ studentId: "s1", absent: true, marks: {} }, { studentId: "s2", absent: false, marks: { a1: 6 } }])], ["CO1"], T);
    expect(r.excludedStudents).toEqual(["s1"]);
    expect(r.perCo.CO1.eligible).toBe(1);
  });
  it("absent in one exam uses the rest", () => {
    const r = internalAttainment([e1, e2], ["CO1"], T);
    expect(r.excludedStudents).toEqual([]);
    expect(r.studentPct.s1.CO1).toBe(90); // only exam 2
    expect(r.studentPct.s2.CO1).toBe(60); // only exam 1
    expect(r.perCo.CO1.level).toBe(3); // both at or above 60
  });
  it("not-conducted and total-only exams are ignored; the ESE is separate", () => {
    const r = internalAttainment([exam([{ studentId: "s1", absent: false, marks: { a1: 10 } }], { conducted: false }), exam([{ studentId: "s1", absent: false, marks: { a1: 10 } }], { entryMode: "TOTAL_ONLY" })], ["CO1"], T);
    expect(r.perCo.CO1.level).toBeNull();
    expect(r.perCo.CO1.eligible).toBe(0);
  });
});

describe("5. survey formula", () => {
  const c1 = { n5: 43, n4: 11, n3: 3, n2: 3, n1: 2 };
  const c2 = { n5: 42, n4: 12, n3: 3, n2: 3, n1: 2 };
  it("question and CO percentages", () => {
    near(questionPct(c1), 89.03, 0.005);
    near(questionPct(c2), 88.71, 0.005);
    const s = coSurvey([c1, c2], T.levels);
    near(s.pct, 88.87, 0.005);
    expect(s.level).toBe(3);
  });
  it("no answers -> No data", () => {
    expect(coSurvey([c1, { n5: 0, n4: 0, n3: 0, n2: 0, n1: 0 }], T.levels)).toEqual({ pct: null, level: null });
  });
});

describe("6. direct and overall (golden stage values, tolerance 0.0005)", () => {
  const internal = [1.7576, 1.5758, 1.7576, 2.6364, 2.0303];
  const directExp = [2.0061, 1.8606, 2.0061, 2.7091, 2.2242];
  const overallExp = [2.3264, 2.2682, 2.3264, 2.6076, 2.4137];
  it("CS3551 CO1-CO5", () => {
    internal.forEach((lv, i) => {
      const d = directAttainment(lv, 3, 2.54, 0.6);
      near(d.directInternal, directExp[i]);
      near(d.overall, overallExp[i]);
      expect(d.provisional).toBe(false);
    });
  });
  it("is provisional when survey or university result is missing (spec 5.5)", () => {
    const a = directAttainment(2, null, 3, 0.6);
    expect(a.directInternal).toBe(2);
    expect(a.provisional).toBe(true);
    const b = directAttainment(2, 3, null, 0.6);
    expect(b.overall).toBeCloseTo(2.2);
    expect(b.provisional).toBe(true);
    expect(directAttainment(null, 3, 3, 0.6).overall).toBeNull();
  });
  it("20:80 course weights the exam at 0.8", () => {
    expect(directAttainment(2, 2, 3, 0.8).overall).toBeCloseTo(0.2 * 2 + 0.8 * 3);
  });
});

// CS3551 Step 5 matrix (the one the later stages were computed from)
const cols = ["PO1","PO2","PO3","PO4","PO5","PO6","PO7","PO8","PO9","PO10","PO11","PO12","PSO1","PSO2","PSO3"];
const rows: Record<string, (number | null)[]> = {
  CO1: [1,1,3,1,3,null,null,null,3,2,2,2,3,1,2],
  CO2: [2,1,3,2,1,null,null,null,2,1,1,3,3,3,2],
  CO3: [3,3,1,2,2,null,null,null,3,2,1,2,3,1,3],
  CO4: [3,1,2,2,2,null,null,null,1,2,1,3,3,1,1],
  CO5: [1,1,2,3,2,null,null,null,3,2,1,2,3,3,3],
};
const matrix = Object.fromEntries(Object.entries(rows).map(([co, v]) => [co, Object.fromEntries(cols.map((c, i) => [c, v[i]]))]));
const cos = Object.keys(rows);
const overall = Object.fromEntries(cos.map((c, i) => [c, [2.3264, 2.2682, 2.3264, 2.6076, 2.4137][i]]));

describe("7 + 10.2. PO calculations (golden)", () => {
  const res = poAttainment(cols, cos, matrix, overall, 60);
  const by = Object.fromEntries(res.map((r) => [r.code, r]));
  it("CO1 row of the computation matrix", () => {
    near(by.PO1.computation.CO1, 0.7755);
    near(by.PO3.computation.CO1, 2.3264);
    near(by.PO10.computation.CO1, 1.5509);
    near(by.PSO1.computation.CO1, 2.3264);
  });
  it("direct attainment per PO (PO columns match the workbook)", () => {
    const exp: Record<string, number> = { PO1: 1.6053, PO2: 1.1064, PO3: 1.7435, PO4: 1.5981, PO5: 1.5962, PO9: 1.8896, PO10: 1.4411, PO11: 0.9513, PO12: 1.9174 };
    // The workbook computed from unrounded overall values, so allow a little more than 0.0005 here.
    for (const [k, v] of Object.entries(exp)) near(by[k].directPO, v, 0.0015);
  });
  it("PSO columns: known workbook error, the app is right", () => {
    // The workbook's PSO cells all use CO1's overall value (2.3264) for every CO, so its PSO1 = 2.3264 and its
    // PSO2/PSO3 are off. PSO1 has mapping 3 for every CO, so the correct value is the plain mean of the overall row.
    near(by.PSO1.directPO, (2.3264 + 2.2682 + 2.3264 + 2.6076 + 2.4137) / 5, 1e-9); // 2.3885
    near(by.PSO1.computation.CO2, 2.2682, 1e-9); // the workbook shows 2.3264 here
  });
  it("maximum and targets (60% default, and 65% as in the workbook)", () => {
    const max: Record<string, number> = { PO1: 2, PO2: 1.4, PO3: 2.2, PO4: 2, PO5: 2, PO9: 2.4, PO10: 1.8, PO11: 1.2, PO12: 2.4, PSO1: 3, PSO2: 1.8, PSO3: 2.2 };
    for (const [k, v] of Object.entries(max)) near(by[k].maxPO, v, 1e-9);
    near(by.PO1.target, 1.2, 1e-9); near(by.PO2.target, 0.84, 1e-9); near(by.PO3.target, 1.32, 1e-9);
    const at65 = poAttainment(cols, cos, matrix, overall, 65).reduce((m, r) => ({ ...m, [r.code]: r }), {} as Record<string, any>);
    near(at65.PO1.target, 1.3, 1e-9); near(at65.PO2.target, 0.91, 1e-9); near(at65.PO3.target, 1.43, 1e-9);
  });
  it("a PO column with no mapping is not scored", () => {
    for (const k of ["PO6", "PO7", "PO8"]) {
      expect(by[k].maxPO).toBeNull(); expect(by[k].directPO).toBeNull(); expect(by[k].target).toBeNull(); expect(by[k].attained).toBeNull();
    }
    expect(by.PO1.attained).toBe(true);
  });
  it("a CO without attainment is skipped, not counted as 0", () => {
    const r = poAttainment(["PO1"], ["CO1", "CO2"], { CO1: { PO1: 3 }, CO2: { PO1: 3 } }, { CO1: 3, CO2: null }, 60)[0];
    expect(r.directPO).toBe(3);
    expect(r.maxPO).toBe(3);
  });
});

describe("10. CO target (R2025)", () => {
  it("row average 2.0 at 80% -> 1.60", () => {
    const m = { CO1: { PO1: 3, PO2: 1 } };
    const t = coTarget("CO1", m, ["PO1", "PO2", "PO3"], 80);
    expect(t.avgMapping).toBe(2);
    expect(t.target).toBeCloseTo(1.6);
    expect(coAttained(1.7, t.target)).toBe(true);
    expect(coAttained(1.5, t.target)).toBe(false);
  });
  it("no mapping -> no target", () => {
    const t = coTarget("CO1", { CO1: {} }, ["PO1"], 80);
    expect(t).toEqual({ avgMapping: null, target: null });
    expect(coAttained(2, t.target)).toBeNull();
  });
});

describe("12. R2025 grade criteria and R2021 grade average", () => {
  const r25: GradeRule[] = [["S",1],["A+",1],["A",1],["B+",1],["B",1],["C+",0],["C",0],["U",0],["SA",0],["WC",0]].map(([g, a]) => ({ grade: g as string, aboveCut: a === 1 }));
  const make = (ok: number, total: number) => [...Array(ok).fill("A"), ...Array(total - ok).fill("U")];
  it.each([[40, 62, 3, 64.516], [31, 62, 2, 50], [27, 62, 0, 43.548]])("%s of %s -> level %s", (ok, tot, lvl, pct) => {
    const r = seeByGradeCriteria(make(ok, tot), r25, T.levels);
    expect(r.level).toBe(lvl);
    expect(r.classPct).toBeCloseTo(pct, 2);
  });
  it("boundaries 60 / 59.9 and 45 / 44.9", () => {
    expect(seeByGradeCriteria(make(60, 100), r25, T.levels).level).toBe(3);
    expect(seeByGradeCriteria(make(599, 1000), r25, T.levels).level).toBe(2);
    expect(seeByGradeCriteria(make(45, 100), r25, T.levels).level).toBe(1);
    expect(seeByGradeCriteria(make(449, 1000), r25, T.levels).level).toBe(0);
  });
  it("no grades -> No data; unknown grades are ignored", () => {
    expect(seeByGradeCriteria([null, "", "??"], r25, T.levels).level).toBeNull();
  });
  it("R2021 grade average of the workbook's real 62 grades is 2.2903", () => {
    const r21: GradeRule[] = [["O",3],["A+",3],["A",3],["B+",2],["B",1],["U",0],["RA",0]].map(([g, v]) => ({ grade: g as string, attainmentValue: v as number, aboveCut: false }));
    const grades = [...Array(4).fill("O"), ...Array(10).fill("A+"), ...Array(18).fill("A"), ...Array(22).fill("B+"), ...Array(2).fill("B"), ...Array(6).fill("U")];
    near(seeByGradeAverage(grades, r21), 2.2903, 0.0001);
  });
});

describe("11. ESE (R2025) uses the same procedure, separately from the internals", () => {
  it("running the procedure on the ESE alone does not touch the internal result", () => {
    const internal = internalAttainment([exam([{ studentId: "s1", absent: false, marks: { a1: 2 } }])], ["CO1"], T);
    const ese = internalAttainment([{ ...exam([{ studentId: "s1", absent: false, marks: { a1: 9 } }]), id: "ESE" }], ["CO1"], T);
    expect(internal.perCo.CO1.level).toBe(0);
    expect(ese.perCo.CO1.level).toBe(3);
  });
});
