"use client";

import { useActionState } from "react";
import { changePassword } from "@/app/actions/auth";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="card space-y-4">
      <label className="block text-sm font-medium">
        Current (temporary) password
        <input name="current" type="password" autoComplete="current-password" required className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">
        New password <span className="font-normal text-slate-500">(at least 8 characters)</span>
        <input name="next" type="password" autoComplete="new-password" required minLength={8} className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">
        New password again
        <input name="again" type="password" autoComplete="new-password" required minLength={8} className="field mt-1" />
      </label>
      {state?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Saving…" : "Save new password"}</button>
    </form>
  );
}
