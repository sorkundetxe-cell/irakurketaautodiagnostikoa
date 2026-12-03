"use client";

import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import { requestSchool } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn w-full" disabled={pending}>{pending ? "Bidaltzen…" : "Bidali eskaera"}</button>;
}

export default function Form() {
  const [state, action] = useFormState(requestSchool, undefined);
  if (state?.ok)
    return (
      <div className="card space-y-4">
        <p className="alert-ok">{state.ok}</p>
        <Link href="/login" className="btn-secondary">Saio-hasierara itzuli</Link>
      </div>
    );
  return (
    <form action={action} className="card space-y-4">
      <fieldset className="space-y-3">
        <legend className="h2">Ikastetxea</legend>
        <div><label className="label" htmlFor="schoolName">Izena</label><input id="schoolName" name="schoolName" className="input" required /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="schoolCode">Kode ofiziala</label><input id="schoolCode" name="schoolCode" className="input" placeholder="adib. 010185" required /></div>
          <div>
            <label className="label" htmlFor="type">Mota</label>
            <select id="type" name="type" className="input" required>
              <option value="LH">Lehen Hezkuntza</option>
              <option value="DBH">DBH</option>
              <option value="IPI">Integratua (LH + DBH)</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="ownership">Titularitatea</label>
          <select id="ownership" name="ownership" className="input" required>
            <option value="PUBLIKOA">Publikoa</option>
            <option value="ITUNPEKOA">Itunpekoa</option>
            <option value="PRIBATUA">Pribatua</option>
          </select>
        </div>
        <div><label className="label" htmlFor="municipality">Herria</label><input id="municipality" name="municipality" className="input" /></div>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="h2">Zuzendaritzako arduraduna</legend>
        <div><label className="label" htmlFor="name">Izena</label><input id="name" name="name" className="input" required /></div>
        <div><label className="label" htmlFor="email">Helbide elektroniko instituzionala</label><input id="email" name="email" type="email" className="input" required /></div>
        <div><label className="label" htmlFor="password">Pasahitza (gutxienez 10 karaktere)</label><input id="password" name="password" type="password" minLength={10} className="input" autoComplete="new-password" required /></div>
      </fieldset>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consent" className="mt-1" required />
        <span>Irakurri dut <Link href="/pribatutasuna" className="link" target="_blank">pribatutasun-informazioa</Link>, eta ikastetxeak datuen arduradun gisa jardungo duela onartzen dut.</span>
      </label>
      {state?.error && <p className="alert-error" role="alert">{state.error}</p>}
      <Submit />
    </form>
  );
}
