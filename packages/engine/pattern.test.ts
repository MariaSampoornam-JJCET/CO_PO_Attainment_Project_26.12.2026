import { describe, expect, it } from "vitest";
import { r2025Pattern, validatePattern, checkMark } from "./pattern";

const cos = ["CO1", "CO2", "CO3", "CO4"];
const filled = () => { const p = r2025Pattern(); p.forEach((q) => q.options.forEach((o) => (o.co = "CO2"))); return p; };

describe("pattern", () => {
  it("R2025 default has 25 questions and 100 marks", () => {
    const p = r2025Pattern();
    expect(p).toHaveLength(25);
    expect(p.reduce((a, q) => a + q.max, 0)).toBe(100);
    expect(p[20].options.map((o) => o.label)).toEqual(["a", "b"]);
  });
  it("needs a CO on every option", () => {
    expect(validatePattern(r2025Pattern(), cos).length).toBe(10 + 10 + 10); // 20 Part A + 5x2 Part B
    expect(validatePattern(filled(), cos)).toEqual([]);
  });
  it("sub-parts must add up (A7)", () => {
    const p = filled();
    p[21].options[1].subParts = [{ label: "1", max: 4 }, { label: "2", max: 7 }];
    const e = validatePattern(p, cos);
    expect(e).toHaveLength(1);
    expect(e[0].message).toMatch(/add up to 11/);
    p[21].options[1].subParts = [{ label: "1", max: 4 }, { label: "2", max: 8 }];
    expect(validatePattern(p, cos)).toEqual([]);
  });
  it("Part A cannot be split; unknown CO is rejected", () => {
    const p = filled();
    p[0].options[0].subParts = [{ label: "1", max: 0.5 }, { label: "2", max: 0.5 }];
    p[1].options[0].co = "CO9";
    expect(validatePattern(p, cos).map((x) => x.question).sort()).toEqual([1, 2]);
  });
  it("mark cell rules", () => {
    expect(checkMark(4, 4)).toBeNull();
    expect(checkMark(2.5, 4)).toBeNull();
    expect(checkMark(5, 4)).toMatch(/more than the maximum of 4/);
    expect(checkMark(2.3, 4)).toMatch(/0.5/);
    expect(checkMark(-1, 4)).toBeTruthy();
  });
});
