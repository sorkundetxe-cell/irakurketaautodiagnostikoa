"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { staffLogin, studentLogin } from "./actions";

function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn w-full" disabled={pending}>
      {pending ? "Sartzen…" : children}
    </button>
  );
}

export default function LoginForms({ defaultStudent }: { defaultStudent: boolean }) {
  const [tab, setTab] = useState<"staff" | "student">(defaultStudent ? "student" : "staff");
  const [staffState, staffAction] = useFormState(staffLogin, undefined);
  const [studentState, studentAction] = useFormState(studentLogin, undefined);

  return (
    <div className="card p-0">
      <div className="grid grid-cols-2 border-b border-stone-200" role="tablist">
        {(["student", "staff"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-4 py-3 text-sm font-semibold ${tab === t ? "border-b-2 border-brand-500 text-brand-700" : "text-stone-500"}`}
          >
            {t === "student" ? "Ikasleak" : "Irakasleak eta zuzendaritza"}
          </button>
        ))}
      </div>

      {tab === "student" ? (
        <form action={studentAction} className="space-y-4 p-5">
          <div>
            <label className="label" htmlFor="code">Zure kodea</label>
            <input id="code" name="code" className="input uppercase tracking-wider" autoComplete="username" required />
          </div>
          <div>
            <label className="label" htmlFor="pin">PINa (6 digitu)</label>
            <input id="pin" name="pin" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} className="input tracking-[0.4em]" autoComplete="current-password" required />
          </div>
          {studentState?.error && <p className="alert-error" role="alert">{studentState.error}</p>}
          <Submit>Sartu</Submit>
          <p className="muted text-center">Kodea eta PINa irakasleak emango dizkizu.</p>
        </form>
      ) : (
        <form action={staffAction} className="space-y-4 p-5">
          <div>
            <label className="label" htmlFor="email">Helbide elektronikoa</label>
            <input id="email" name="email" type="email" className="input" autoComplete="username" required />
          </div>
          <div>
            <label className="label" htmlFor="password">Pasahitza</label>
            <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
          </div>
          {staffState?.error && <p className="alert-error" role="alert">{staffState.error}</p>}
          <Submit>Saioa hasi</Submit>
          <p className="muted text-center">
            Irakasleak zuzendaritzaren gonbidapen bidez sartzen dira.
            <br />
            Ikastetxe berria? <Link href="/erregistratu" className="link">Eskatu alta</Link>
          </p>
        </form>
      )}
    </div>
  );
}
