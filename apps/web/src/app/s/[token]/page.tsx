import { prisma } from "@copo/db";
import { SurveyForm } from "./SurveyForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Course end survey", robots: { index: false, follow: false } };

/** Public page for students. No login. Shows only the course name and the questions. */
export default async function PublicSurvey({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await prisma.surveyLink.findUnique({
    where: { token },
    include: { offering: { include: { course: { select: { code: true, name: true } }, surveyEntries: { where: { source: "ONLINE", text: { not: "" } }, orderBy: [{ co: { order: "asc" } }, { slot: "asc" }], include: { co: { select: { code: true } } } } } } },
  });
  const wrap = (children: React.ReactNode) => <main className="mx-auto max-w-xl px-4 py-8">{children}</main>;
  if (!link) return wrap(<p className="card text-sm">This survey link is not valid. Please check the link you were given.</p>);
  const now = new Date();
  const open = link.status === "OPEN" && (!link.closesAt || link.closesAt > now) && (!link.opensAt || link.opensAt <= now);
  const c = link.offering.course;
  if (!open) return wrap(<div className="card"><h1 className="text-lg font-semibold">{c.code} · {c.name}</h1><p className="mt-2 text-sm">This survey is closed.</p></div>);
  return wrap(
    <div className="card">
      <h1 className="text-lg font-semibold">Course end survey</h1>
      <p className="text-sm text-slate-600">{c.code} · {c.name}</p>
      <p className="mt-2 text-sm text-slate-600">Rate how well you can do each of the following. Your answers help improve the course. You can submit once.</p>
      <SurveyForm token={token} questions={link.offering.surveyEntries.map((e) => ({ id: e.id, co: e.co.code, text: e.text }))} needsCode={!!link.accessCode} />
    </div>,
  );
}
