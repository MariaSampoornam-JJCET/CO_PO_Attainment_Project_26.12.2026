import { describe, expect, it } from "vitest";
import { cleanSuggestion, searchedUrls } from "./flipped-ai";

const found = new Set(["https://example.edu/oop", "https://example.org/video"]);

describe("cleanSuggestion", () => {
  it("keeps only links that the web search returned", () => {
    const r = cleanSuggestion({ materials: [{ title: "Notes", url: "https://example.edu/oop" }, { title: "Made up", url: "https://example.com/none" }, { title: "Video", url: "https://example.org/video" }], activities: "a", remarks: "b", views: "c" }, found);
    expect(r).toEqual({ materials: "Notes: https://example.edu/oop\nVideo: https://example.org/video", activities: "a", remarks: "b", views: "c" });
  });
  it("copes with a missing or odd answer", () => {
    expect(cleanSuggestion(null, found)).toEqual({ materials: "", activities: "", remarks: "", views: "" });
  });
});

describe("searchedUrls", () => {
  it("reads result links and skips search errors", () => {
    const urls = searchedUrls([{ type: "web_search_tool_result", content: [{ type: "web_search_result", url: "https://example.edu/oop" }] }, { type: "web_search_tool_result", content: { error_code: "unavailable" } }, { type: "text" }]);
    expect([...urls]).toEqual(["https://example.edu/oop"]);
  });
});
