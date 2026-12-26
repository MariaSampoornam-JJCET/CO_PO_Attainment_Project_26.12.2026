import { describe, expect, it } from "vitest";
import { DEFAULT_THRESHOLDS } from "./settings";
import { classify, distribution, internalOutOf40, learnerRow, markBucket, summarise, universityCategory } from "./learners";

const t = DEFAULT_THRESHOLDS.learner;

describe("learner rules", () => {
  it("Performance: above 75 Bright, 50 to 75 Average, below 50 Weak", () => {
    expect(classify(75.5, false, t).performance).toBe("Bright");
    expect(classify(75, false, t).performance).toBe("Average");
    expect(classify(50, false, t).performance).toBe("Average");
    expect(classify(49.9, false, t).performance).toBe("Weak");
  });
  it("Category: 50 and above Fast, below 50 Slow (only two values)", () => {
    expect(classify(50, false, t).category).toBe("Fast Learner");
    expect(classify(49.5, false, t).category).toBe("Slow Learner");
    expect(classify(90, false, t).category).toBe("Fast Learner");
  });
  it("absent and not-entered students are neither slow nor fast", () => {
    expect(classify(null, true, t)).toEqual({ performance: "Absent", category: "Absent" });
    expect(classify(null, false, t)).toEqual({ performance: "No marks", category: "No marks" });
  });
  it("the retest replaces the original, and the before result keeps the original", () => {
    const r = learnerRow({ absent: false, original: 29, retest: 59 }, t);
    expect(r.effective).toBe(59);
    expect(r.category).toBe("Fast Learner");
    expect(r.before.category).toBe("Slow Learner");
  });
  it("an absent student with a retest mark is judged on it", () => {
    const r = learnerRow({ absent: true, original: null, retest: 62 }, t);
    expect(r.category).toBe("Fast Learner");
    expect(r.before.category).toBe("Absent");
  });
  it("thresholds are editable: fast limit 60", () => {
    expect(classify(55, false, { ...t, fast: 60 }).category).toBe("Slow Learner");
  });
  it("summary counts and percentages, before and after retest", () => {
    const rows = [learnerRow({ absent: false, original: 29, retest: 59 }, t), learnerRow({ absent: false, original: 80, retest: null }, t), learnerRow({ absent: true, original: null, retest: null }, t), learnerRow({ absent: false, original: 40, retest: null }, t)];
    const now = summarise(rows);
    expect(now).toMatchObject({ strength: 4, slow: 1, fast: 2, absent: 1, bright: 1 });
    expect(now.slowPct).toBe(25);
    expect(summarise(rows, "before")).toMatchObject({ slow: 2, fast: 1 });
  });
  it("buckets round first, then pick by lower bound", () => {
    expect(markBucket(49.6)).toBe("50-60");
    expect(markBucket(49.4)).toBe("41-49");
    expect(markBucket(0)).toBe("0-10");
    expect(markBucket(100)).toBe("91-100");
    expect(distribution([5, 55, 55.2, null])["50-60"]).toBe(2);
  });
  it("internal marks out of 40 scale by the exams conducted", () => {
    expect(internalOutOf40([80, 70, 60])).toBe(28);
    expect(internalOutOf40([80, 60, null])).toBe(28);
    expect(internalOutOf40([null, null])).toBeNull();
  });
  it("university: failed grade is slow, others fast", () => {
    expect(universityCategory(true)).toBe("Slow Learner");
    expect(universityCategory(false)).toBe("Fast Learner");
  });
});
