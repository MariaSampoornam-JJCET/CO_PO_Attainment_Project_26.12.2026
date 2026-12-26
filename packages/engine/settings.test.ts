import { describe, expect, it } from "vitest";
import { DEFAULT_THRESHOLDS, internalPctFromSeeWeight, resolveThresholds, seeWeightFromInternal, validateThresholds } from "./settings";

describe("thresholds", () => {
  it("fills defaults for empty or broken JSON", () => {
    expect(resolveThresholds(null)).toEqual(DEFAULT_THRESHOLDS);
    expect(resolveThresholds({ levels: { l3: "x" } }).levels.l3).toBe(60);
  });
  it("keeps valid saved values and takes the PO target from the regulation", () => {
    expect(resolveThresholds({ studentCoPct: 55 }).studentCoPct).toBe(55);
    expect(resolveThresholds({}, 65).poTargetPct).toBe(65);
  });
  it("accepts defaults and rejects bad ones", () => {
    expect(validateThresholds(DEFAULT_THRESHOLDS)).toBeNull();
    expect(validateThresholds({ ...DEFAULT_THRESHOLDS, levels: { l3: 40, l2: 50, l1: 45 } })).toMatch(/Level 3/);
    expect(validateThresholds({ ...DEFAULT_THRESHOLDS, studentCoPct: 0 })).toMatch(/between 1 and 100/);
    expect(validateThresholds({ ...DEFAULT_THRESHOLDS, learner: { bright: 40, weak: 50, fast: 50 } })).toMatch(/Weak/);
  });
  it("converts Internal : SEE", () => {
    expect(seeWeightFromInternal(40)).toBe(0.6);
    expect(seeWeightFromInternal(20)).toBe(0.8);
    expect(seeWeightFromInternal(101)).toBeNull();
    expect(internalPctFromSeeWeight(0.6)).toBe(40);
  });
});
