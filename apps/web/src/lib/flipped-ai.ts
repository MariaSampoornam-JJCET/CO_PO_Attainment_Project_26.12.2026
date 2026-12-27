import Anthropic from "@anthropic-ai/sdk";

export type FlippedSuggestion = { materials: string; activities: string; remarks: string; views: string };
export type FlippedResult = { ok: true; suggestion: FlippedSuggestion } | { ok: false; error: string };

const SYSTEM = `You help an engineering faculty member draft the report of one flipped classroom session (students study the material before class and apply it in class).
Search the web for freely available study material on the topic (lecture notes, tutorials, videos) suited to undergraduate engineering students, then answer.
- materials: 2 to 4 items, each with a short title and a URL copied exactly from your search results.
- activities: 2 to 4 sentences on in-class activities that fit the topic and the knowledge level.
- remarks: 1 to 2 sentences about the session.
- views: 1 to 2 sentences of suggestions or other views.
You did not attend the session. In remarks and views, use what the faculty's note says happened. Do not invent events, attendance, student reactions or results. Without a note, write only general statements about the aim and follow-up.
Plain text, simple English, no markdown.`;

const SCHEMA = {
  type: "object",
  properties: {
    materials: { type: "array", items: { type: "object", properties: { title: { type: "string" }, url: { type: "string" } }, required: ["title", "url"], additionalProperties: false } },
    activities: { type: "string" },
    remarks: { type: "string" },
    views: { type: "string" },
  },
  required: ["materials", "activities", "remarks", "views"],
  additionalProperties: false,
} as const;

/** The links the web search actually returned. */
export function searchedUrls(content: unknown[]): Set<string> {
  const out = new Set<string>();
  for (const b of content as any[]) if (b?.type === "web_search_tool_result" && Array.isArray(b.content)) for (const r of b.content) if (typeof r?.url === "string") out.add(r.url);
  return out;
}

/** A link the search did not return is dropped, so the report never carries a made-up address. */
export function cleanSuggestion(raw: unknown, found: Set<string>): FlippedSuggestion {
  const r = (raw ?? {}) as { materials?: unknown; activities?: unknown; remarks?: unknown; views?: unknown };
  const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 1500) : "");
  const materials = (Array.isArray(r.materials) ? (r.materials as any[]) : []).filter((m) => found.has(m?.url)).map((m) => `${text(m.title)}: ${m.url}`).join("\n");
  return { materials, activities: text(r.activities), remarks: text(r.remarks), views: text(r.views) };
}

/** Drafts one session. Only the course, topic, knowledge level and the faculty's note go out: no names or marks. */
export async function suggestFlipped(input: { course: string; topic: string; kLevel: string; note: string }): Promise<FlippedResult> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: JSON.stringify({ course: input.course, topic: input.topic, knowledge_level: input.kLevel || "not given", faculty_note: input.note || "none" }) },
  ];
  const found = new Set<string>();
  try {
    const client = new Anthropic();
    for (let turn = 0; turn < 3; turn++) {
      const res = await client.beta.messages
        .stream({
          model: "claude-opus-5-6",
          max_tokens: 16000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA as any } },
          tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 4 }],
          system: SYSTEM,
          messages,
        })
        .finalMessage();
      for (const u of searchedUrls(res.content)) found.add(u);
      if (res.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: res.content }); continue; }
      if (res.stop_reason === "refusal") return { ok: false, error: "The AI declined this request. Please fill the fields yourself." };
      if (res.stop_reason !== "end_turn") return { ok: false, error: "The AI answer was incomplete. Please try again." };
      // text written around the searches comes first: the JSON is the last text block
      const last = res.content.filter((b) => b.type === "text").pop();
      if (!last || last.type !== "text") return { ok: false, error: "The AI returned no answer. Please try again." };
      return { ok: true, suggestion: cleanSuggestion(JSON.parse(last.text), found) };
    }
    return { ok: false, error: "The search took too long. Please try again." };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || (e instanceof Error && /authentication method|api.?key/i.test(e.message)))
      return { ok: false, error: "AI suggestions are not switched on yet. The administrator must add an Anthropic API key (ANTHROPIC_API_KEY) to the server settings." };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, error: "The AI service is busy. Please wait a minute and try again." };
    if (e instanceof Anthropic.APIConnectionError) return { ok: false, error: "Could not reach the AI service. Check the internet connection and try again." };
    console.error(e);
    return { ok: false, error: "The AI suggestion failed. Please try again, or fill the fields yourself." };
  }
}
