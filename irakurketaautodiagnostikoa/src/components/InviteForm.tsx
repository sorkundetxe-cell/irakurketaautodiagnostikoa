"use client";

import { useFormState, useFormStatus } from "react-dom";

type State = { error?: string; ok?: string; data?: string } | undefined;

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn" disabled={pending}>{pending ? "Sortzen…" : "Sortu gonbidapena"}</button>;
}

export function InviteForm({ action }: { action: (s: State, f: FormData) => Promise<State> }) {
  const [state, formAction] = useFormState(action, undefined);
  return (
    <div className="space-y-3">
      <form action={formAction} className="flex flex-wrap items-end gap-3">
        <div><label className="label" htmlFor="email">Helbide elektronikoa</label><input id="email" name="email" type="email" className="input w-72" required /></div>
        <div>
          <label className="label" htmlFor="role">Rola</label>
          <select id="role" name="role" className="input w-44"><option value="TEACHER">Irakaslea</option><option value="DIRECTOR">Zuzendaritza</option></select>
        </div>
        <Submit />
      </form>
      {state?.error && <p className="alert-error">{state.error}</p>}
      {state?.ok && (
        <div className="alert-ok space-y-2">
          <p>{state.ok}</p>
          <code className="block break-all rounded bg-white p-2 text-xs text-stone-800">{state.data}</code>
          <button type="button" className="btn-secondary px-3 py-1 text-xs" onClick={() => navigator.clipboard.writeText(state.data ?? "")}>Kopiatu esteka</button>
        </div>
      )}
    </div>
  );
}
