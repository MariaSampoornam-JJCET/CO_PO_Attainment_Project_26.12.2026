"use client";

import { useActionState } from "react";
import { submitSurvey } from "@/app/actions/survey";

const SCALE = [[5, "Very high"], [4, "High"], [3, "Average"], [2, "Below average"], [1, "Low"]] as const;

export function SurveyForm({ token, questions, needsCode }: { token: string; questions: { id: string; co: string; text: string }[]; needsCode: boolean }) {
  const [state, action, pending] = useActionState(submitSurvey.bind(null, token), undefined);
  if (state?.done) return <p role="status" className="mt-4 rounded-md bg-green-50 px-3 py-3 text-sm text-green-800">Thank you. Your answers were submitted.</p>;
  return (
    <form action={action} className="mt-4 space-y-5">
      {needsCode && (
        <label className="block text-sm font-medium">Class code (given by your faculty)
          <input name="code" className="field mt-1" autoComplete="off" required />
        </label>
      )}
      <label className="block text-sm font-medium">Register number
        <input name="regNo" className="field mt-1" autoComplete="off" required />
      </label>
      {questions.map((q, i) => (
        <fieldset key={q.id} className="space-y-1">
          <legend className="text-sm font-medium">{i + 1}. {q.text}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {SCALE.map(([v, label]) => (
              <label key={v} className="flex items-center gap-1.5"><input type="radio" name={`q_${q.id}`} value={v} required /> {label}</label>
            ))}
          </div>
        </fieldset>
      ))}
      {state?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Submitting…" : "Submit"}</button>
    </form>
  );
}
