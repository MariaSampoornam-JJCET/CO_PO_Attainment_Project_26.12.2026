/** AI draft of a flipped class session with Google's Gemini API, which has a free tier (key from Google AI Studio). */
export type FlippedSuggestion = { searches: string[]; activities: string; remarks: string; views: string };
export type FlippedResult = { ok: true; suggestion: FlippedSuggestion } | { ok: false; error: string };

const MODEL = "gemini-3.8-flash";

const SYSTEM = `You help an engineering faculty member draft the report of one flipped classroom session (students study the material before class and apply it in class).
- searches: 2 to 3 short search phrases that would find good study material on the topic. Never write web addresses.
- activities: 2 to 4 sentences on in-class activities that fit the topic and the knowledge level.
- remarks: 1 to 2 sentences about the session.
- views: 1 to 2 sentences of suggestions or other views.
You did not attend the session. In remarks and views, use what the faculty's note says happened. Do not invent events, attendance, student reactions or results. Without a note, write only general statements about the aim and follow-up.
Plain text, simple English, no markdown.`;

const SCHEMA = {
  type: "object",
  properties: { searches: { type: "array", items: { type: "string" } }, activities: { type: "string" }, remarks: { type: "string" }, views: { type: "string" } },
  required: ["searches", "activities", "remarks", "views"],
};

/** Search pages for a phrase. The free tier has no web search, so the faculty picks the real page. */
export const materialSearches = (phrase: string) => {
  const q = encodeURIComponent(phrase);
  return [
    { label: "YouTube", url: `https://www.youtube.com/results?search_query=${q}` },
    { label: "NPTEL", url: `https://www.google.com/search?q=${q}+site%3Anptel.ac.in` },
    { label: "Web", url: `https://www.google.com/search?q=${q}` },
  ];
};

/** The answer text is in the "model_output" step of the response. */
export function readSuggestion(body: unknown): FlippedSuggestion | null {
  const b = body as { status?: string; steps?: { type?: string; content?: { type?: string; text?: string }[] }[] } | null;
  if (b?.status !== "completed") return null;
  const out = (b.steps ?? []).filter((s) => s.type === "model_output").pop();
  const json = (out?.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : "")).join("");
  try {
    const r = JSON.parse(json) as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 1500) : "");
    const searches = (Array.isArray(r.searches) ? r.searches : []).map(text).filter(Boolean).slice(0, 3);
    return { searches, activities: text(r.activities), remarks: text(r.remarks), views: text(r.views) };
  } catch {
    return null;
  }
}

/** Only the course, topic, knowledge level and the faculty's note go out: no names or marks. */
export async function suggestFlipped(input: { course: string; topic: string; kLevel: string; note: string }): Promise<FlippedResult> {
  const fail = (error: string): FlippedResult => ({ ok: false, error });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail("AI suggestions are not switched on yet. The administrator must add a free Google AI Studio key (GEMINI_API_KEY) to the server settings.");
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key, "Api-Revision": "2026-05-20" },
      body: JSON.stringify({
        model: MODEL,
        input: `${SYSTEM}\n\nSession:\n${JSON.stringify({ course: input.course, topic: input.topic, knowledge_level: input.kLevel || "not given", faculty_note: input.note || "none" })}`,
        response_format: { type: "text", mime_type: "application/json", schema: SCHEMA },
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (res.status === 429) return fail("The free limit is used up for now. Please try again later.");
    if (!res.ok) {
      console.error("Gemini", res.status, (await res.text()).slice(0, 500));
      return fail(`The AI service returned an error (${res.status}). The administrator can check the key and the server log.`);
    }
    const suggestion = readSuggestion(await res.json());
    return suggestion ? { ok: true, suggestion } : fail("The AI gave no usable answer. Please try again, or fill the fields yourself.");
  } catch (e) {
    console.error(e);
    return fail("Could not reach the AI service. Check the internet connection and try again.");
  }
}
