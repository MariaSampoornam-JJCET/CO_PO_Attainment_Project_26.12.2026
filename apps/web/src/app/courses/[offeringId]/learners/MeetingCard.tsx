/** Fills the circular and minutes of a learner meeting (SL_FL layout) as a Word file. The form only sends meeting details, no student data. */
export function MeetingCard({ offeringId, exam, label, slow, fast, retests, chair }: { offeringId: string; exam: string; label: string; slow: number; fast: number; retests: number; chair: string }) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section className="card no-print">
      <h3 className="text-sm font-semibold">Circular and minutes for {label}</h3>
      <p className="mt-1 text-sm text-slate-600">Fill the meeting details and download the Word file. It has the circular with the student table and signature column, then the minutes of the meeting. You can edit the text in Word. The student lists use the marks in the test itself, so they stay the same after the retest.</p>
      <form method="get" action={`/courses/${offeringId}/learners/download`} className="mt-3 grid gap-3 sm:grid-cols-3">
        <input type="hidden" name="exam" value={exam} />
        <label className="text-sm">Circular date<input type="date" name="circ" defaultValue={today} className="field mt-1" /></label>
        <label className="text-sm">Meeting date<input type="date" name="date" defaultValue={today} className="field mt-1" /></label>
        <label className="text-sm">Time<input type="time" name="time" defaultValue="13:00" className="field mt-1" /></label>
        <label className="text-sm">Venue<input name="venue" defaultValue="Classroom" maxLength={80} className="field mt-1" /></label>
        <label className="text-sm sm:col-span-2">Chairperson<input name="chair" defaultValue={chair} maxLength={80} className="field mt-1" /></label>
        <div className="flex flex-wrap gap-2 sm:col-span-3">
          <button className="btn" name="btn" value="meeting-slow" disabled={slow === 0}>Slow learners: circular and minutes ({slow})</button>
          <button className="btn" name="btn" value="meeting-fast" disabled={fast === 0}>Fast learners: circular and minutes ({fast})</button>
          <button className="btn-light" name="btn" value="retest" disabled={slow === 0}>Slow learners retest marks sheet{retests ? ` (${retests} entered)` : ""}</button>
        </div>
      </form>
    </section>
  );
}
