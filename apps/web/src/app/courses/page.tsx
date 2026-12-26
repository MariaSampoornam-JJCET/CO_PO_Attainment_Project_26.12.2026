import { AppHeader } from "@/components/AppHeader";
import { requireUser } from "@/lib/auth";

export default async function CoursesPage() {
  const user = await requireUser();
  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-xl font-semibold">My courses</h1>
        <div className="card mt-4 text-sm text-slate-600">
          You have no courses yet. Course setup arrives in the next step of the build.
        </div>
      </main>
    </>
  );
}
