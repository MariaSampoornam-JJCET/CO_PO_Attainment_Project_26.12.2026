import { requireUser } from "@/lib/auth";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function ChangePasswordPage() {
  const user = await requireUser({ allowTempPassword: true });
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="mb-1 text-xl font-semibold">Choose your own password</h1>
      <p className="mb-6 text-sm text-slate-600">
        {user.mustChangePassword
          ? "You are using a temporary password. Please set a new one to continue."
          : "Enter your current password and a new one."}
      </p>
      <ChangePasswordForm />
    </main>
  );
}
