"use client";

import { useFormState, useFormStatus } from "react-dom";
import { acceptInvitation } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn w-full" disabled={pending}>{pending ? "Sortzen…" : "Sortu kontua"}</button>;
}

export default function Form({ token, email }: { token: string; email: string }) {
  const [state, action] = useFormState(acceptInvitation, undefined);
  return (
    <form action={action} className="card space-y-4">
      <input type="hidden" name="token" value={token} />
      <div><label className="label">Helbide elektronikoa</label><input className="input bg-stone-100" value={email} readOnly /></div>
      <div><label className="label" htmlFor="name">Zure izena</label><input id="name" name="name" className="input" required /></div>
      <div><label className="label" htmlFor="password">Pasahitza (gutxienez 10 karaktere)</label><input id="password" name="password" type="password" minLength={10} className="input" autoComplete="new-password" required /></div>
      {state?.error && <p className="alert-error" role="alert">{state.error}</p>}
      <Submit />
    </form>
  );
}
