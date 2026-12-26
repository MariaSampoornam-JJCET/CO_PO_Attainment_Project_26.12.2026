import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="mb-1 text-2xl font-semibold text-indigo-700">CO-PO Attainment</h1>
      <p className="mb-6 text-sm text-slate-600">Log in with your college email. Accounts are created by your HOD.</p>
      <LoginForm />
    </main>
  );
}
