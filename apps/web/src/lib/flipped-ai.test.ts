import { describe, expect, it } from "vitest";
import { materialSearches, readSuggestion } from "./flipped-ai";

const answer = (text: string, status = "completed") => ({ status, steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text }] }] });

describe("readSuggestion", () => {
  it("reads the JSON from the model output step", () => {
    const r = readSuggestion(answer(JSON.stringify({ searches: ["OOP inheritance", " "], activities: "a", remarks: "b", views: "c" })));
    expect(r).toEqual({ searches: ["OOP inheritance"], activities: "a", remarks: "b", views: "c" });
  });
  it("gives nothing for an unfinished or unreadable answer", () => {
    expect(readSuggestion(answer("{}", "incomplete"))).toBeNull();
    expect(readSuggestion(answer("not json"))).toBeNull();
    expect(readSuggestion({ status: "completed", steps: [] })).toBeNull();
  });
});

describe("materialSearches", () => {
  it("builds search pages from a phrase, so no address is made up", () => {
    expect(materialSearches("C++ classes")[0]).toEqual({ label: "YouTube", url: "https://www.youtube.com/results?search_query=C%2B%2B%20classes" });
  });
});
