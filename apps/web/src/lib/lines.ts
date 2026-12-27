/** One statement per line. Numbering pasted from a document ("M1", "PEO2:", "3.") is dropped: the app numbers them itself. */
export const statementLines = (text: string) =>
  text.split("\n").map((l) => l.trim().replace(/^(?:(?:M|PEO)\s*\d+[.):]?|\d+[.)])\s+/i, "").trim()).filter(Boolean);
