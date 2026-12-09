"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/actions/auth";
import { Icon } from "@/components/ui/Icon";

const initialState: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error ? (
        <p
          role="alert"
          className="rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {state.error}
        </p>
      ) : null}

      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-soft">
        Email
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="editor@unjbg.local"
          className="control px-3 py-2.5 text-sm font-normal text-ink"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-soft">
        Contrasena
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="control px-3 py-2.5 text-sm font-normal text-ink"
        />
      </label>

      <button
        type="submit"
        disabled={pending}
        className="control-button mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Entrando..." : "Entrar"}
        {!pending ? <Icon name="arrow-right" className="size-4" /> : null}
      </button>
    </form>
  );
}
