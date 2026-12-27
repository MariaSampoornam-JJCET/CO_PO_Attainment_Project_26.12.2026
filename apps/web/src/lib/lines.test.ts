import { describe, expect, it } from "vitest";
import { statementLines } from "./lines";

describe("statementLines", () => {
  it("keeps one statement per line and drops pasted numbering", () => {
    expect(statementLines("M1\tTo produce graduates.\r\n\r\n M2 To provide labs. \nPEO3: Work ethically\n4. Learn\nMake them present papers")).toEqual(
      ["To produce graduates.", "To provide labs.", "Work ethically", "Learn", "Make them present papers"]);
  });
});
