"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="card space-y-4">
      <label className="block text-sm font-medium">
        College email
        <input name="email" type="email" autoComplete="username" required defaultValue={state?.email ?? ""} className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">
        Password
        <input name="password" type="password" autoComplete="current-password" required className="field mt-1" />
      </label>
      {state?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Checking…" : "Log in"}</button>
      <p className="text-xs text-slate-500">Forgot your password? Ask your HOD to reset it.</p>
    </form>
  );
}
