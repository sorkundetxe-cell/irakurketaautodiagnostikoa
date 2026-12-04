"use client";

import { useFormState, useFormStatus } from "react-dom";

type Cred = { code: string; pin: string };
type State = { error?: string; ok?: string; data?: Cred[] } | undefined;

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button className="btn" disabled={pending}>{pending ? "Sortzen…" : label}</button>;
}

/** Ikasle berriak sortu edo PINa berrezarri, eta sarbide-txartelak behin bakarrik erakutsi. */
export function CredentialsForm({
  action,
  hidden,
  withCount = false,
  label,
  schoolName,
  groupLabel,
  pinsStored = false,
}: {
  action: (s: State, f: FormData) => Promise<State>;
  hidden: Record<string, string>;
  withCount?: boolean;
  label: string;
  schoolName: string;
  groupLabel?: string;
  pinsStored?: boolean;
}) {
  const [state, formAction] = useFormState(action, undefined);
  const creds = state?.data ?? [];
  return (
    <div className="space-y-3">
      <form action={formAction} className="flex flex-wrap items-end gap-3 no-print">
        {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {withCount && (
          <div>
            <label className="label" htmlFor="count">Ikasle kopurua</label>
            <input id="count" name="count" type="number" min={1} max={40} defaultValue={1} className="input w-28" />
          </div>
        )}
        <Submit label={label} />
      </form>
      {state?.error && <p className="alert-error">{state.error}</p>}
      {creds.length > 0 && (
        <div className="space-y-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900 no-print">
            {pinsStored
              ? "Inprimatu txartelak. Zuzendaritzak geroago ere ikus ditzake PINak («Kodeak eta etiketak» orrian). Plataformak ez du izenik gordetzen."
              : "⚠️ PINak orain bakarrik ikusten dira. Inprimatu txartelak edo idatzi kodea eta PINa ikastetxeko zerrenda pribatuan (ikaslearen izenarekin). Plataformak ez du izenik gordetzen."}
          </p>
          <button type="button" className="btn-secondary no-print" onClick={() => window.print()}>Inprimatu txartelak</button>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {creds.map((c) => (
              <div key={c.code} className="rounded-lg border border-dashed border-stone-400 bg-white p-3 text-sm">
                <div className="text-xs text-stone-500">{schoolName}{groupLabel ? ` · ${groupLabel}` : ""}</div>
                <div className="mt-1">Izena: ______________________</div>
                <div className="mt-1">Kodea: <b className="font-mono">{c.code}</b></div>
                <div>PINa: <b className="font-mono tracking-widest">{c.pin}</b></div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
