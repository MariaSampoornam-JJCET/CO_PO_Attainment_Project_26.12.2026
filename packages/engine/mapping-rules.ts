/**
 * Rule-based CO -> PO/PSO mapping draft. Pure, offline, free: it reads the words of each CO and its K-level.
 * It is only a starting point; the faculty always reviews every cell before saving.
 */
export type RuleSuggestion = { co: string; po: string; level: 1 | 2 | 3; reason: string };
type Rule = { re: RegExp; w: 1 | 2 };

const S = 2 as const; // strong keyword
const W = 1 as const; // weak keyword

const RULES: Record<string, Rule[]> = {
  PO2: [
    { re: /\banaly[sz]\w*/, w: S }, { re: /\bformulat\w*/, w: S }, { re: /\bdiagnos\w*|\bdebug\w*|\btrace\b/, w: S },
    { re: /\bproblem\w*/, w: W }, { re: /\bevaluat\w*|\bcompar\w*|\btrade-?offs?\b|\bidentif\w*/, w: W },
  ],
  PO3: [
    { re: /\bdesign\w*/, w: S }, { re: /\bdevelop\w*|\bbuild\w*|\bconstruct\w*|\bcreat\w*|\barchitect\w*|\bdevis\w*/, w: S },
    { re: /\bimplement\w*|\bmodel\w*|\bsolution\w*/, w: W },
  ],
  PO4: [
    { re: /\binvestigat\w*|\bexperiment\w*|\bempirical\w*|\bresearch\w*/, w: S },
    { re: /\btest\w*|\bvalidat\w*|\bmeasur\w*|\bbenchmark\w*|\binterpret\w*|\bsurvey\w*/, w: W },
  ],
  PO5: [
    { re: /\btools?\b|\bframeworks?\b|\blibrar(y|ies)\b|\bide\b|\bapis?\b|\bgit\b|\bdocker\b|\bsimulat\w*|\bplatforms?\b/, w: S },
    { re: /\btechnolog\w*|\bpackages?\b|\bsoftware\b|\btechniques?\b/, w: W },
  ],
  PO6: [
    { re: /\bsociet\w*|\bsocial\w*|\benvironment\w*|\bsustainab\w*|\bsafety\b|\bhealth\b|\blegal\w*|\bculture\w*/, w: S },
    { re: /\bprivacy\b|\bsecurity\b|\bpublic\b/, w: W },
  ],
  PO7: [
    { re: /\bethic\w*|\bintegrity\b|\bplagiar\w*|\bhuman values\b/, w: S },
    { re: /\bprofessional\w*|\blicen[sc]\w*|\blaws?\b/, w: W },
  ],
  PO8: [
    { re: /\bteams?\b|\bcollaborat\w*|\bleader\w*|\bgroup\b/, w: S }, { re: /\bmembers?\b|\bpair\b/, w: W },
  ],
  PO9: [
    { re: /\bcommunicat\w*|\bpresent\w*|\breports?\b|\bdocumentation\b/, w: S },
    { re: /\bwrit(e|ing)\b|\bdocument\b|\bdiscuss\w*|\bdemonstrat\w*|\bexplain\w*/, w: W },
  ],
  PO10: [
    { re: /\bproject\w*|\bmanage\w*|\bbudget\w*|\bcost\w*|\bschedul\w*|\bestimat\w*/, w: S },
    { re: /\bplan\w*|\blife ?cycle\b/, w: W },
  ],
  PO11: [
    { re: /\blife-?long\b|\bself-?(study|learning)\b|\bemerging\b|\badapt\w*|\bnew technolog\w*|\blatest\b/, w: S },
    { re: /\blearn\w*|\bupdate\w*|\btrends?\b/, w: W },
  ],
  PSO1: [
    { re: /\bprogram\w*|\bcod(e|ing)\b|\balgorithm\w*|\bjava\b|\bpython\b|\bc\+\+|\bscript\w*/, w: S },
    { re: /\bimplement\w*|\bclass(es)?\b|\bobjects?\b|\binherit\w*|\bpolymorph\w*|\bexception\w*|\bthreads?\b|\bsyntax\b|\bcompil\w*/, w: W },
  ],
  PSO2: [
    { re: /\bapplications?\b|\bweb\b|\bcloud\b|\bmobile\b|\benterprise\b|\bbusiness\b|\bautomat\w*|\bdeploy\w*|\bdatabases?\b/, w: S },
    { re: /\bsystems?\b|\bserver\w*|\bnetwork\w*|\bintegrat\w*|\bsolutions?\b|\bsoftware\b/, w: W },
  ],
  PSO3: [
    { re: /\bresearch\w*|\bnovel\b|\binnovat\w*|\bstate-of-the-art\b/, w: S },
    { re: /\bemerging\b|\binvestigat\w*|\bmachine learning\b|\bdata mining\b/, w: W },
  ],
};

const K_BASE: Record<string, 1 | 2 | 3> = { K1: 1, K2: 2, K3: 2, K4: 3, K5: 3, K6: 3 };
const MAX_EXTRA = 3; // besides PO1, at most this many other columns per CO

export function suggestMappingByRules(cos: { code: string; text: string; kLevel: string }[], columnCodes: string[]): RuleSuggestion[] {
  const cols = new Set(columnCodes);
  const out: RuleSuggestion[] = [];
  for (const co of cos) {
    const text = co.text.toLowerCase();
    if (!text.trim()) continue;
    const base = K_BASE[co.kLevel.trim().toUpperCase()] ?? 2;

    if (cols.has("PO1")) out.push({ co: co.code, po: "PO1", level: base, reason: "Every technical CO builds on engineering knowledge." });

    const scored: { code: string; score: number; hits: string[] }[] = [];
    for (const [code, rules] of Object.entries(RULES)) {
      if (!cols.has(code)) continue;
      let score = 0;
      const hits: string[] = [];
      for (const r of rules) {
        const m = text.match(r.re);
        if (m) { score += r.w; hits.push(m[0]); }
      }
      if (score >= 2) scored.push({ code, score, hits });
    }
    scored.sort((a, b) => b.score - a.score || columnCodes.indexOf(a.code) - columnCodes.indexOf(b.code));
    for (const s of scored.slice(0, MAX_EXTRA)) {
      const level = Math.min(base, s.score >= 4 ? 3 : 2) as 1 | 2 | 3;
      out.push({ co: co.code, po: s.code, level, reason: `CO mentions: ${s.hits.join(", ")}.` });
    }
  }
  return out;
}
