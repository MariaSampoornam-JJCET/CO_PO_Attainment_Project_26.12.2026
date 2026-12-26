import { describe, expect, it } from "vitest";
import { suggestMappingByRules } from "./mapping-rules";

const cols = ["PO1","PO2","PO3","PO4","PO5","PO6","PO7","PO8","PO9","PO10","PO11","PSO1","PSO2","PSO3"];
const find = (r: ReturnType<typeof suggestMappingByRules>, co: string, po: string) => r.find((x) => x.co === co && x.po === po);

describe("suggestMappingByRules", () => {
  it("maps a design-and-implement CO to PO3 and PSO1, strength from the K-level", () => {
    const r = suggestMappingByRules([{ code: "CO1", text: "Design and develop Java programs using classes and objects", kLevel: "K3" }], cols);
    expect(find(r, "CO1", "PO1")?.level).toBe(2);
    expect(find(r, "CO1", "PO3")?.level).toBe(2);
    expect(find(r, "CO1", "PSO1")).toBeTruthy();
  });
  it("a higher K-level gives a higher level", () => {
    const r = suggestMappingByRules([{ code: "CO1", text: "Analyze and evaluate the problem and compare designs", kLevel: "K4" }], cols);
    expect(find(r, "CO1", "PO2")?.level).toBe(3);
  });
  it("leaves empty COs alone and only uses columns that exist", () => {
    expect(suggestMappingByRules([{ code: "CO1", text: "  ", kLevel: "K2" }], cols)).toEqual([]);
    const r = suggestMappingByRules([{ code: "CO1", text: "Write programs and design systems", kLevel: "K3" }], ["PO1", "PO3"]);
    expect(r.every((x) => ["PO1", "PO3"].includes(x.po))).toBe(true);
  });
  it("never maps more than PO1 plus 3 others per CO", () => {
    const text = "design develop analyze investigate tools framework team project communicate ethics society program";
    expect(suggestMappingByRules([{ code: "CO1", text, kLevel: "K5" }], cols).length).toBeLessThanOrEqual(4);
  });
});
