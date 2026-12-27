import { AppHeader } from "@/components/AppHeader";
import { requireAdmin } from "@/lib/auth";
import { ProfileForm } from "./ProfileForm";

export default async function DepartmentPage() {
  const admin = await requireAdmin();
  const d = admin.department;
  return (
    <>
      <AppHeader user={admin} />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-xl font-semibold">Department profile, {d.name}</h1>
        <p className="mt-1 text-sm text-slate-600">Vision, mission and PEOs are entered once here, for use in the course handout of every course in the department.</p>
        <ProfileForm vision={d.vision ?? ""} missions={d.missions.join("\n")} peos={d.peos.join("\n")} />
      </main>
    </>
  );
}
