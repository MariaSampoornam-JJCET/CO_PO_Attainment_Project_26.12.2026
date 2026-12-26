"use client";

import { setArchived } from "@/app/actions/course";

export function ArchiveButton({ offeringId, archived }: { offeringId: string; archived: boolean }) {
  return (
    <form action={async () => { await setArchived(offeringId, !archived); }} className="mt-3">
      <button className="btn-light" onClick={(e) => { if (!archived && !confirm("Archive this course? It becomes read-only until you reopen it.")) e.preventDefault(); }}>
        {archived ? "Reopen course" : "Archive course"}
      </button>
    </form>
  );
}
