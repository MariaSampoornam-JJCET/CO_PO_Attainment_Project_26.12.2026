import { describe, expect, it } from "vitest";
import { cleanVisit, openHourReport, type Visit } from "./openhour";

const students = [{ id: "s1", regNo: "R1", name: "Anu" }, { id: "s2", regNo: "R2", name: "Bala" }];
const v = (date: string, studentIds: string[], topic: string): Visit => ({ date, time: "16:00", studentIds, topic, doubt: "d", clarification: "c", material: "" });

describe("cleanVisit", () => {
  it("trims the text and keeps only students of this course, once each", () => {
    const r = cleanVisit({ date: "2026-10-05", time: "16:00", studentIds: ["s1", "s1", "other"], topic: " Loops ", doubt: " why ", clarification: "so", material: "" }, new Set(["s1"]));
    expect(r).toEqual({ visit: { date: "2026-10-05", time: "16:00", studentIds: ["s1"], topic: "Loops", doubt: "why", clarification: "so", material: "" } });
  });
  it("says what is missing", () => {
    expect(cleanVisit({ date: "", studentIds: ["s1"], topic: "t", doubt: "d", clarification: "c" }, new Set(["s1"]))).toEqual({ error: "Enter the date of the visit." });
    expect(cleanVisit({ date: "2026-10-05", studentIds: [], topic: "t", doubt: "d", clarification: "c" }, new Set(["s1"]))).toEqual({ error: "Tick at least one student." });
    expect(cleanVisit({ date: "2026-10-05", studentIds: ["s1"], topic: "t", doubt: "", clarification: "c" }, new Set(["s1"]))).toEqual({ error: "Enter the topic, the doubt and how it was cleared." });
  });
});

describe("openHourReport", () => {
  it("lists one row per student per visit in date order, with attendance and topics", () => {
    const r = openHourReport([v("2026-10-09", ["s1"], "Loops"), v("2026-10-05", ["s2", "s1"], "loops")], students);
    expect(r.rows.map((x) => [x.date, x.regNo])).toEqual([["2026-10-05", "R1"], ["2026-10-05", "R2"], ["2026-10-09", "R1"]]);
    expect(r.attendance).toEqual([{ regNo: "R1", name: "Anu", dates: ["2026-10-05", "2026-10-09"] }, { regNo: "R2", name: "Bala", dates: ["2026-10-05"] }]);
    expect(r.visits).toBe(2);
    expect(r.topics).toEqual([{ topic: "loops", count: 2 }]);
  });
});
