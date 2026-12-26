"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setExamFlags } from "@/app/actions/exam";

export function ExamFlags({ offeringId, type, canEdit, conducted, entryMode }: { offeringId: string; type: string; canEdit: boolean; conducted: boolean; entryMode: "QUESTION_WISE" | "TOTAL_ONLY" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (f: Parameters<typeof setExamFlags>[2]) => start(async () => { await setExamFlags(offeringId, type, f); router.refresh(); });
  return (
    <div className="flex flex-wrap items-center gap-4 text-sm">
      <label className="flex items-center gap-2"><input type="checkbox" disabled={!canEdit || pending} checked={conducted} onChange={(e) => set({ conducted: e.target.checked })} /> This exam was conducted</label>
      <label className="flex items-center gap-2">Entry mode
        <select className="field w-44" disabled={!canEdit || pending} value={entryMode} onChange={(e) => set({ entryMode: e.target.value as "QUESTION_WISE" | "TOTAL_ONLY" })}>
          <option value="QUESTION_WISE">Question-wise (needed for CO attainment)</option>
          <option value="TOTAL_ONLY">Total only</option>
        </select>
      </label>
    </div>
  );
}
