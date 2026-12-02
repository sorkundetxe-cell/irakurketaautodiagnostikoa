"use client";

import { useFormState, useFormStatus } from "react-dom";
import { importTest } from "../actions";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn" disabled={pending}>{pending ? "Inportatzen…" : "Inportatu"}</button>;
}

export default function ImportForm() {
  const [state, action] = useFormState(importTest, undefined);
  return (
    <form action={action} className="space-y-3">
      <textarea name="json" rows={10} className="input font-mono text-xs" placeholder='{"title": "...", "stage": "DBH", "grade": 2, "forms": {"A": {...}, "B": {...}}}' required />
      {state?.error && <p className="alert-error">{state.error}</p>}
      {state?.ok && <p className="alert-ok">{state.ok}</p>}
      <Submit />
    </form>
  );
}
