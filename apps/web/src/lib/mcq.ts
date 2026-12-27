export type Mcq = { q: string; options: string[]; answer: number };

/**
 * Reads MCQs pasted from a Word or PDF document. Accepted shape (as in the department's files):
 *   1. Question text
 *   A) option   B) option   C) option   D) option        (or a. / a) / (a))
 *   Answer: B                                              (or "Answer: b) text")
 * A separate "Answer Key:" list at the end ("1. B – note") is also read.
 */
export function parseMcqs(text: string): { items: Mcq[]; problems: string[] } {
  const lines = text.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean);
  const items: { q: string; options: string[]; answer: number }[] = [];
  const problems: string[] = [];
  const keys = new Map<number, number>();
  let inKey = false;
  let cur: { q: string; options: string[]; answer: number } | null = null;
  const opt = /^\(?([A-Da-d])[).]\s*(.+)$/;
  const ans = /^answer\s*[:\-]?\s*\(?([A-Da-d])\b/i;
  for (const l of lines) {
    if (/^answer key\s*:?$/i.test(l)) { inKey = true; continue; }
    if (inKey) { const m = /^(\d+)[.)]\s*\(?([A-Da-d])\b/.exec(l); if (m) keys.set(Number(m[1]), "ABCD".indexOf(m[2].toUpperCase())); continue; }
    const a = ans.exec(l);
    if (a && cur) { cur.answer = "ABCD".indexOf(a[1].toUpperCase()); continue; }
    const o = opt.exec(l);
    if (o && cur && cur.options.length < 4) {
      // "A) x   B) y   C) z   D) w" on one line: cut at each following letter, in order
      let rest = o[2];
      for (const next of "BCD".slice("ABCD".indexOf(o[1].toUpperCase()))) {
        const cut = new RegExp(`\\s+\\(?[${next}${next.toLowerCase()}][).]\\s*`).exec(rest);
        if (!cut) break;
        cur.options.push(rest.slice(0, cut.index).trim());
        rest = rest.slice(cut.index + cut[0].length);
      }
      cur.options.push(rest.trim());
      continue;
    }
    const q = /^(\d+)[.)]\s*(.+)$/.exec(l);
    if (q) { cur = { q: q[2].trim(), options: [], answer: -1 }; items.push(cur); continue; }
    if (cur && cur.options.length === 0) cur.q += " " + l; // question continues on the next line
    else if (cur && cur.options.length > 0) cur.options[cur.options.length - 1] += " " + l;
  }
  items.forEach((it, i) => { if (it.answer < 0 && keys.has(i + 1)) it.answer = keys.get(i + 1)!; });
  items.forEach((it, i) => {
    if (it.options.length !== 4) problems.push(`Question ${i + 1} has ${it.options.length} options (4 needed).`);
    else if (it.answer < 0) problems.push(`Question ${i + 1} has no answer marked.`);
  });
  return { items: items.filter((it) => it.options.length === 4 && it.answer >= 0), problems };
}
