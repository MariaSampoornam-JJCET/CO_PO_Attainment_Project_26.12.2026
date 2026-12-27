import { describe, expect, it } from "vitest";
import { parseMcqs } from "./mcq";

describe("parseMcqs", () => {
  it("reads questions with an Answer line", () => {
    const r = parseMcqs("1. What is X?\na) one\nb) two\nc) three\nd) four\nAnswer: c) three\n2. Second\nA) a\nB) b\nC) c\nD) d\nAnswer: A");
    expect(r.problems).toEqual([]);
    expect(r.items).toEqual([{ q: "What is X?", options: ["one", "two", "three", "four"], answer: 2 }, { q: "Second", options: ["a", "b", "c", "d"], answer: 0 }]);
  });
  it("reads a final Answer Key list and reports incomplete questions", () => {
    const r = parseMcqs("1. JSP stands for\nA) Java Standard Page\nB) Java Server Pages\nC) Java Service Program\nD) Java Servlet Page\n2. Half\nA) x\nB) y\nAnswer Key:\n1. B – Full form.\n2. A");
    expect(r.items).toHaveLength(1);
    expect(r.items[0].answer).toBe(1);
    expect(r.problems[0]).toMatch(/Question 2 has 2 options/);
  });
});

describe("parseMcqs, department layouts", () => {
  it("reads four options written on one line", () => {
    const r = parseMcqs("1. Pick one\nA) red   B) green   C) blue   D) black\nAnswer: B");
    expect(r.problems).toEqual([]);
    expect(r.items).toEqual([{ q: "Pick one", options: ["red", "green", "blue", "black"], answer: 1 }]);
  });
  it("leaves out a question with no answer instead of guessing A", () => {
    const r = parseMcqs("1. Q\nA) a\nB) b\nC) c\nD) d");
    expect(r.items).toEqual([]);
    expect(r.problems).toEqual(["Question 1 has no answer marked."]);
  });
});
