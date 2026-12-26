/** Spec 5.3 and 5.5. `null` means "No data". Nothing is rounded. */
export type Direct = { directInternal: number | null; overall: number | null; provisional: boolean; reasons: string[] };

export const W_INTERNAL_IN_DIRECT = 0.8; // internal : survey is fixed at 80 : 20
export const W_SURVEY_IN_DIRECT = 0.2;

export function directAttainment(
  internalLevel: number | null,
  surveyLevel: number | null,
  seeLevel: number | null,
  seeWeight: number, // share of the semester-end exam, e.g. 0.6 for "40 : 60"
): Direct {
  const reasons: string[] = [];
  let directInternal: number | null;
  if (internalLevel === null) {
    directInternal = null;
    reasons.push("No internal marks for this CO yet");
  } else if (surveyLevel === null) {
    directInternal = internalLevel; // survey missing: 80:20 ignored
    reasons.push("Survey missing");
  } else {
    directInternal = W_INTERNAL_IN_DIRECT * internalLevel + W_SURVEY_IN_DIRECT * surveyLevel;
  }

  let overall: number | null;
  if (directInternal === null) overall = null;
  else if (seeLevel === null) {
    overall = directInternal; // university result missing
    reasons.push("University result missing");
  } else overall = (1 - seeWeight) * directInternal + seeWeight * seeLevel;

  return { directInternal, overall, provisional: reasons.length > 0, reasons };
}
