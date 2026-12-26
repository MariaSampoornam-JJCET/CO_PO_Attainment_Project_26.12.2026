import Anthropic from "@anthropic-ai/sdk";

export type MappingSuggestion = { co: string; po: string; level: 1 | 2 | 3; reason: string };
export type MappingResult = { ok: true; mappings: MappingSuggestion[] } | { ok: false; error: string };

type CoIn = { code: string; text: string; kLevel: string };
type PoIn = { code: string; title: string; text: string };

const SYSTEM = `You help engineering faculty draft the CO-PO (and CO-PSO) mapping matrix of a course under outcome-based education (NBA / Anna University style).

Mapping levels: 3 = substantial (strong, direct contribution), 2 = moderate, 1 = slight (low).
Rules:
- Map a CO to a PO or PSO only when the CO's wording clearly supports that outcome. A sparse matrix is normal: most COs map to roughly 1 to 4 columns, and some COs map to none.
- Use the CO's verb and its K-level (Bloom's: K1 remember, K2 understand, K3 apply, K4 analyze, K5 evaluate, K6 create) to judge strength: lower K-levels support PO1 (knowledge) at low to moderate levels; higher K-levels support analysis, design, investigation and tool usage more strongly.
- Use only the PO/PSO codes you are given. Never invent a code.
- Give each mapping a reason of at most 15 words that quotes or paraphrases the CO wording.
- Do not map the same CO to the same code twice.
Return only the JSON that matches the schema.`;

const SCHEMA = {
  type: "object",
  properties: {
    mappings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          co: { type: "string" },
          po: { type: "string" },
          level: { type: "integer", enum: [1, 2, 3] },
          reason: { type: "string" },
        },
        required: ["co", "po", "level", "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["mappings"],
  additionalProperties: false,
} as const;

/** Keeps only valid, de-duplicated suggestions that use real CO and PO/PSO codes. */
export function cleanMappings(raw: unknown, coCodeList: string[], poCodeList: string[]): MappingSuggestion[] {
  const coCodes = new Set(coCodeList);
  const poCodes = new Set(poCodeList);
  const seen = new Set<string>();
  const out: MappingSuggestion[] = [];
  for (const m of Array.isArray(raw) ? (raw as any[]) : []) {
    const key = `${m?.co}|${m?.po}`;
    if (!coCodes.has(m?.co) || !poCodes.has(m?.po) || ![1, 2, 3].includes(m?.level) || seen.has(key)) continue;
    seen.add(key);
    out.push({ co: m.co, po: m.po, level: m.level, reason: String(m.reason ?? "").slice(0, 200) });
  }
  return out;
}

/**
 * Asks Claude for a DRAFT CO-PO mapping. Only course text goes out (course name, CO text, PO text):
 * never student names, register numbers or marks. The faculty reviews and edits the draft before saving.
 */
export async function suggestMapping(course: { code: string; name: string }, cos: CoIn[], pos: PoIn[]): Promise<MappingResult> {
  const client = new Anthropic();
  const user = JSON.stringify({
    course: `${course.code} ${course.name}`,
    course_outcomes: cos.map((c) => ({ code: c.code, text: c.text, k_level: c.kLevel || "not given" })),
    outcomes_to_map_against: pos.map((p) => ({ code: p.code, title: p.title, text: p.text })),
  });

  try {
    const res = await client.messages.create({
      model: "claude-opus-5-6",
      max_tokens: 16000,
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA as any } },
      system: SYSTEM,
      messages: [{ role: "user", content: user }],
    });

    if (res.stop_reason === "refusal") return { ok: false, error: "The AI declined this request. Please fill the matrix by hand." };
    if (res.stop_reason === "max_tokens") return { ok: false, error: "The answer was cut short. Please try again." };
    if ((res.stop_reason as string) === "schema_enforcement_failed") return { ok: false, error: "The AI answer was not in the expected form. Please try again." };

    const block = res.content.find((b) => b.type === "text");
    if (!block || block.type !== "text") return { ok: false, error: "The AI returned no answer. Please try again." };
    const parsed = JSON.parse(block.text) as { mappings?: unknown };

    const mappings = cleanMappings(parsed.mappings, cos.map((c) => c.code), pos.map((p) => p.code));
    return { ok: true, mappings };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || (e instanceof Error && /authentication method|api.?key/i.test(e.message)))
      return { ok: false, error: "AI suggestions are not switched on yet. The administrator must add an Anthropic API key (ANTHROPIC_API_KEY) to the server settings." };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, error: "The AI service is busy. Please wait a minute and try again." };
    if (e instanceof Anthropic.APIConnectionError) return { ok: false, error: "Could not reach the AI service. Check the internet connection and try again." };
    if (e instanceof Anthropic.APIError) return { ok: false, error: `The AI service returned an error (${e.status}). Please try again, or fill the matrix by hand.` };
    return { ok: false, error: "The AI suggestion failed. Please try again, or fill the matrix by hand." };
  }
}
