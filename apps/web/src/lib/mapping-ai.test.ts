import { describe, expect, it } from "vitest";
import { cleanMappings } from "./mapping-ai";

describe("cleanMappings", () => {
  it("keeps valid rows and drops invented codes, bad levels and duplicates", () => {
    const raw = [
      { co: "CO1", po: "PO1", level: 3, reason: "ok" },
      { co: "CO1", po: "PO1", level: 2, reason: "duplicate" },
      { co: "CO9", po: "PO1", level: 1, reason: "unknown CO" },
      { co: "CO1", po: "PO99", level: 1, reason: "unknown PO" },
      { co: "CO2", po: "PSO1", level: 4, reason: "bad level" },
      { co: "CO2", po: "PSO1", level: 2 },
    ];
    expect(cleanMappings(raw, ["CO1", "CO2"], ["PO1", "PSO1"])).toEqual([
      { co: "CO1", po: "PO1", level: 3, reason: "ok" },
      { co: "CO2", po: "PSO1", level: 2, reason: "" },
    ]);
  });
  it("returns nothing for a non-array", () => {
    expect(cleanMappings({}, ["CO1"], ["PO1"])).toEqual([]);
  });
});
